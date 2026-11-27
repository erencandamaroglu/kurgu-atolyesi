// Kurgu Atolyesi: hardware-only Direct3D 11 PCM energy analysis. No UI or network.
#define NOMINMAX
#include <Windows.h>
#include <d3d11.h>
#include <d3dcompiler.h>
#include <dxgi1_2.h>
#include <wrl/client.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>
using Microsoft::WRL::ComPtr;
static void check(HRESULT hr, const char* what) { if (FAILED(hr)) throw std::runtime_error(what); }
static std::string utf8(const wchar_t* s) { int n = WideCharToMultiByte(CP_UTF8, 0, s, -1, nullptr, 0, nullptr, nullptr); std::string v(n, 0); WideCharToMultiByte(CP_UTF8, 0, s, -1, &v[0], n, nullptr, nullptr); if (!v.empty()) v.pop_back(); return v; }
static std::string json(const std::string& s) { std::string r="\""; for (unsigned char c:s) { if(c=='"'||c=='\\') {r+='\\'; r+=c;} else if(c<32) r+=' '; else r+=c; } return r+'"'; }
static uint32_t u32(const std::vector<uint8_t>& b, size_t p) { if(p+4>b.size()) throw std::runtime_error("Truncated WAV"); uint32_t v; memcpy(&v,b.data()+p,4); return v; }
static uint16_t u16(const std::vector<uint8_t>& b, size_t p) { if(p+2>b.size()) throw std::runtime_error("Truncated WAV"); uint16_t v; memcpy(&v,b.data()+p,2); return v; }
static const char* shader = R"HLSL(
ByteAddressBuffer pcm : register(t0);
RWStructuredBuffer<float> levels : register(u0);
cbuffer Settings : register(b0) { uint frameCount; uint channels; uint step; uint windows; };
float sampleAt(uint sampleIndex) {
  uint packed = pcm.Load((sampleIndex >> 1) * 4);
  uint bits = (sampleIndex & 1) == 0 ? packed & 65535 : packed >> 16;
  int signedValue = (int)(bits << 16) >> 16;
  return signedValue / 32768.0;
}
[numthreads(64,1,1)]
void main(uint3 id : SV_DispatchThreadID) {
  if (id.x >= windows) return;
  uint begin = id.x * step;
  uint count = min(step, frameCount - begin);
  float strongest = 0;
  for (uint channel=0; channel<channels; channel++) {
    float sum = 0;
    for (uint i=0; i<count; i++) { float v = sampleAt((begin+i)*channels+channel); sum += v*v; }
    strongest = max(strongest, sqrt(sum / count));
  }
  levels[id.x] = 20.0 * log10(max(0.000001, strongest));
}
)HLSL";

int wmain(int argc, wchar_t** argv) {
  try {
    ComPtr<IDXGIFactory1> factory;
    check(CreateDXGIFactory1(IID_PPV_ARGS(&factory)), "DXGI could not initialize");
    ComPtr<IDXGIAdapter1> adapter, selected;
    DXGI_ADAPTER_DESC1 selectedDesc={}; bool nvidia=false;
    for (UINT i=0; factory->EnumAdapters1(i, &adapter) != DXGI_ERROR_NOT_FOUND; i++) {
      DXGI_ADAPTER_DESC1 d={}; adapter->GetDesc1(&d);
      if (!(d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE) && d.VendorId != 0x1414) {
        nvidia = nvidia || d.VendorId == 0x10de;
        if (!selected || d.DedicatedVideoMemory > selectedDesc.DedicatedVideoMemory) {selected=adapter; selectedDesc=d;}
      }
      adapter.Reset();
    }
    if (!selected) throw std::runtime_error("No hardware GPU found; select CPU");
    ComPtr<ID3D11Device> device; ComPtr<ID3D11DeviceContext> context;
    D3D_FEATURE_LEVEL feature;
    D3D_FEATURE_LEVEL wanted[] = {D3D_FEATURE_LEVEL_11_0};
    check(D3D11CreateDevice(selected.Get(),D3D_DRIVER_TYPE_UNKNOWN,nullptr,0,wanted,1,D3D11_SDK_VERSION,&device,&feature,&context), "GPU compute unavailable; select CPU");
    ComPtr<ID3DBlob> shaderCode, error;
    HRESULT compiled = D3DCompile(shader, strlen(shader), nullptr,nullptr,nullptr,"main","cs_5_0",D3DCOMPILE_OPTIMIZATION_LEVEL3,0,&shaderCode,&error);
    if (FAILED(compiled)) throw std::runtime_error(error ? static_cast<const char*>(error->GetBufferPointer()) : "GPU shader could not compile");
    ComPtr<ID3D11ComputeShader> compute;
    check(device->CreateComputeShader(shaderCode->GetBufferPointer(),shaderCode->GetBufferSize(),nullptr,&compute), "GPU compute shader could not load");
    const std::string adapterName=utf8(selectedDesc.Description);
    if (argc == 2 && wcscmp(argv[1], L"--info") == 0) {
      std::cout << "{\"available\":true,\"backend\":\"Direct3D11\",\"adapter\":" << json(adapterName) << ",\"nvidia\":" << (nvidia?"true":"false") << "}";
      return 0;
    }
    if (argc != 2) throw std::runtime_error("A PCM16 WAV input is required");
    std::ifstream file(argv[1],std::ios::binary);
    if (!file) throw std::runtime_error("WAV file could not open");
    file.seekg(0,std::ios::end); auto length=file.tellg(); file.seekg(0);
    if(length<44 || length>INT32_MAX) throw std::runtime_error("WAV size is invalid");
    std::vector<uint8_t> bytes(static_cast<size_t>(length)); file.read(reinterpret_cast<char*>(bytes.data()),length);
    if(memcmp(bytes.data(),"RIFF",4)||memcmp(bytes.data()+8,"WAVE",4)) throw std::runtime_error("Not a WAV file");
    uint32_t rate=0, channels=0, dataOffset=0, dataBytes=0, encoding=0, bits=0;
    for(size_t p=12;p+8<=bytes.size();) {
      uint32_t size=u32(bytes,p+4); if(p+8+size>bytes.size()) throw std::runtime_error("Truncated WAV chunk");
      if(memcmp(bytes.data()+p,"fmt ",4)==0 && size>=16) {encoding=u16(bytes,p+8);channels=u16(bytes,p+10);rate=u32(bytes,p+12);bits=u16(bytes,p+22);}
      if(memcmp(bytes.data()+p,"data",4)==0) {dataOffset=static_cast<uint32_t>(p+8);dataBytes=size;}
      p+=8+size+(size%2);
    }
    if(encoding!=1||bits!=16||channels<1||channels>8||rate<8000||!dataOffset) throw std::runtime_error("PCM16 WAV is required");
    uint32_t frames=dataBytes/(2*channels),step=static_cast<uint32_t>(std::round(rate*0.02)), count=(frames+step-1)/step;
    std::vector<float> output(count);
    context->CSSetShader(compute.Get(),nullptr,0);
    for(uint32_t first=0;first<count;first+=4096) {
      uint32_t batch=std::min(4096u,count-first), firstFrame=first*step, frameCount=std::min(batch*step,frames-firstFrame);
      uint32_t inputSize=frameCount*channels*2, aligned=(inputSize+3)&~3u;
      std::vector<uint8_t> input(aligned); memcpy(input.data(),bytes.data()+dataOffset+firstFrame*channels*2,inputSize);
      D3D11_BUFFER_DESC desc={}; desc.ByteWidth=aligned;desc.Usage=D3D11_USAGE_IMMUTABLE;desc.BindFlags=D3D11_BIND_SHADER_RESOURCE;desc.MiscFlags=D3D11_RESOURCE_MISC_BUFFER_ALLOW_RAW_VIEWS;
      D3D11_SUBRESOURCE_DATA init={};init.pSysMem=input.data(); ComPtr<ID3D11Buffer> inputBuffer;
      check(device->CreateBuffer(&desc,&init,&inputBuffer),"GPU input allocation failed");
      D3D11_SHADER_RESOURCE_VIEW_DESC view={};view.Format=DXGI_FORMAT_R32_TYPELESS;view.ViewDimension=D3D11_SRV_DIMENSION_BUFFEREX;view.BufferEx.NumElements=aligned/4;view.BufferEx.Flags=D3D11_BUFFEREX_SRV_FLAG_RAW;
      ComPtr<ID3D11ShaderResourceView> srv;check(device->CreateShaderResourceView(inputBuffer.Get(),&view,&srv),"GPU input view failed");
      desc={};desc.ByteWidth=batch*4;desc.Usage=D3D11_USAGE_DEFAULT;desc.BindFlags=D3D11_BIND_UNORDERED_ACCESS;desc.MiscFlags=D3D11_RESOURCE_MISC_BUFFER_STRUCTURED;desc.StructureByteStride=4;
      ComPtr<ID3D11Buffer> outBuffer;check(device->CreateBuffer(&desc,nullptr,&outBuffer),"GPU output allocation failed");
      ComPtr<ID3D11UnorderedAccessView> uav;check(device->CreateUnorderedAccessView(outBuffer.Get(),nullptr,&uav),"GPU output view failed");
      desc={};desc.ByteWidth=16;desc.Usage=D3D11_USAGE_IMMUTABLE;desc.BindFlags=D3D11_BIND_CONSTANT_BUFFER;
      uint32_t params[]={frameCount,channels,step,batch};init.pSysMem=params;ComPtr<ID3D11Buffer> constants;
      check(device->CreateBuffer(&desc,&init,&constants),"GPU constants failed");
      ID3D11ShaderResourceView* srvs[]={srv.Get()}; ID3D11UnorderedAccessView* uavs[]={uav.Get()}; ID3D11Buffer* cb[]={constants.Get()};
      context->CSSetShaderResources(0,1,srvs);context->CSSetUnorderedAccessViews(0,1,uavs,nullptr);context->CSSetConstantBuffers(0,1,cb);context->Dispatch((batch+63)/64,1,1);
      desc={};desc.ByteWidth=batch*4;desc.Usage=D3D11_USAGE_STAGING;desc.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
      ComPtr<ID3D11Buffer> readback;check(device->CreateBuffer(&desc,nullptr,&readback),"GPU readback allocation failed");
      context->CopyResource(readback.Get(),outBuffer.Get());D3D11_MAPPED_SUBRESOURCE mapped={};check(context->Map(readback.Get(),0,D3D11_MAP_READ,0,&mapped),"GPU readback failed");
      memcpy(output.data()+first,mapped.pData,batch*4);context->Unmap(readback.Get(),0);
      ID3D11ShaderResourceView* emptySrv[]={nullptr};ID3D11UnorderedAccessView* emptyUav[]={nullptr};context->CSSetShaderResources(0,1,emptySrv);context->CSSetUnorderedAccessViews(0,1,emptyUav,nullptr);
    }
    std::cout << std::setprecision(7) << "{\"device\":\"gpu\",\"backend\":\"Direct3D11\",\"adapter\":" << json(adapterName) << ",\"duration\":" << double(frames)/rate << ",\"stepSeconds\":" << double(step)/rate << ",\"levels\":[";
    for(size_t i=0;i<output.size();i++) { if(i)std::cout<<',';std::cout<<(std::isfinite(output[i])?output[i]:-120.0f); }
    std::cout<<"]}";
    return 0;
  } catch(const std::exception& e) {std::cerr<<e.what();return 1;}
}
