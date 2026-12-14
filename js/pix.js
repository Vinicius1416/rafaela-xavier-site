/* Gera o PIX "copia e cola" (BR Code) com o valor certo, direto no navegador. */
(function () {
  function emv(id, value) { var v = String(value); return id + String(v.length).padStart(2, '0') + v; }
  function crc16(p) {
    var crc = 0xffff;
    for (var i = 0; i < p.length; i++) {
      crc ^= p.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) { crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1; crc &= 0xffff; }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }
  function strip(s, max) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().slice(0, max).trim();
  }
  window.pixPayload = function (o) {
    var p = emv('00', '01') +
      emv('26', emv('00', 'br.gov.bcb.pix') + emv('01', String(o.key).trim())) +
      emv('52', '0000') + emv('53', '986') + emv('54', o.amount.toFixed(2)) + emv('58', 'BR') +
      emv('59', strip(o.name, 25) || 'RECEBEDOR') + emv('60', strip(o.city, 15) || 'SAO PAULO') +
      emv('62', emv('05', (o.txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***')) + '6304';
    return p + crc16(p);
  };
})();
