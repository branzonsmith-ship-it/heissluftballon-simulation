// Reihenfolge im optionalen Flugbuch. Die Reise selbst braucht keine Auswahl.
(function() {
  'use strict';
  const $=id=>document.getElementById(id);
  const rows=[...$('chapters').querySelectorAll('button')];
  for(const [i,row] of rows.entries()) {
    const order=document.createElement('span');
    order.setAttribute('aria-hidden','true');
    order.className='order';
    order.textContent=i===rows.length-1?'∞':String(i+1).padStart(2,'0');
    row.prepend(order);
  }
})();
