'use strict';
(function () {
  var status = document.getElementById('status');
  var button = document.getElementById('test');
  var output = document.getElementById('log');
  status.textContent = 'Tarayıcı betiği çalışıyor; Node kontrolü düğmeye basınca başlar.';
  button.disabled = false;
  button.addEventListener('click', function () {
    button.disabled = true;
    var load = window.cep_node && window.cep_node.require;
    if (!load) { output.textContent = 'HATA: cep_node.require bulunamadı.'; button.disabled = false; return; }
    var names = ['fs','path','os','crypto','child_process'], index = 0;
    output.textContent = 'Node nesnesi bulundu.\n';
    function next() {
      if (index === names.length) { output.textContent += 'TAMAM: yerel modüller yüklendi; süreç başlatılmadı.'; button.disabled = false; return; }
      var name = names[index++];
      output.textContent += name + ' yükleniyor...\n';
      setTimeout(function () {
        try { load(name); output.textContent += name + ' OK\n'; next(); }
        catch (error) { output.textContent += 'HATA: ' + String(error); button.disabled = false; }
      }, 100);
    }
    next();
  });
})();
