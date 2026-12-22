const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu = $('#toggle');
const modal = $('dialog');
let lenis;

function setMenu(open) {
  document.body.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close ×' : 'Menu ☰';
  if (open) lenis?.stop();
  else lenis?.start();
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
$('nav').onclick = () => setMenu(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('open')) setMenu(false);
});
matchMedia('(max-width:760px)').onchange = () => setMenu(false);

// Native dialog handles keyboard focus and Escape.
all('.zoom').forEach(card => card.onclick = () => {
  const img = card.querySelector('img');
  $('dialog img').src = img.src;
  $('dialog img').alt = img.alt;
  $('dialog p').textContent = card.dataset.caption;
  modal.showModal();
  lenis?.stop();
  if (motion) modal.animate([{opacity:0,scale:'.96'},{opacity:1,scale:'1'}],300);
});
modal.onclick = e => {
  if (e.target === modal || e.target.closest('button')) modal.close();
};
modal.onclose = () => lenis?.start();

const slides = all('.slide');
let index = 0;
all('.caption button').forEach((btn,i) => btn.onclick = () => {
  slides[index].hidden = true;
  index = (index + (i ? 1 : -1) + slides.length) % slides.length;
  const next = slides[index];
  next.hidden = false;
  $('.caption i').textContent = '0' + (index+1) + ' / ' + next.dataset.caption.replace(/ · .*,/, ',');
  if (motion) next.animate([{opacity:0},{opacity:1}],450);
});

// Capture old coordinates before masonry reflows, then animate to the new ones.
all('.filters button').forEach(btn => btn.onclick = () => {
  const cards = all('.grid .art');
  const positions = cards.map(card => card.getBoundingClientRect());
  all('.filters button').forEach(b => b.setAttribute('aria-pressed', b === btn));
  cards.forEach(card => card.hidden = !['All',card.dataset.category].includes(btn.textContent));
  if (!motion) return;
  ScrollTrigger.refresh();
  cards.forEach((card,i) => {
    if (card.hidden) return;
    const old = positions[i], box = card.getBoundingClientRect();
    const start = old.width ? 'translate('+(old.x-box.x)+'px,'+(old.y-box.y)+'px)' : 'scale(.93)';
    card.animate([{transform:start,opacity:.15},{transform:'none',opacity:1}],{duration:500,easing:'ease-out'});
  });
});

if (motion) {
  gsap.registerPlugin(ScrollTrigger);
  lenis = new Lenis({anchors:true});
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  if ($('.hero')) {
    gsap.from('.hero h1 > *',{clipPath:'inset(0 0 100% 0)',y:35,duration:1,stagger:.15,ease:'power3.out',clearProps:'all'});
    gsap.from('.feature',{opacity:0,y:25,duration:1});
  }
  ScrollTrigger.batch('.reveal',{start:'top 96%',once:true,onEnter: group => {
    gsap.from(group,{opacity:0,y:32,stagger:.075,duration:.65,clearProps:'opacity,transform'});
    group.forEach(el => {
      const img = el.matches('img') ? el : el.querySelector('img');
      if(img) gsap.from(img,{clipPath:'inset(0 0 100% 0)',duration:.85,ease:'power3.out'});
    });
  }});
  all('.art,.paper').forEach(el => gsap.fromTo(el.querySelectorAll('img'),{yPercent:-4},{
    yPercent:4,ease:'none',scrollTrigger:{trigger:el,start:'top bottom',end:'bottom top',scrub:true}
  }));
  window.addEventListener('load',()=>ScrollTrigger.refresh());
  if (matchMedia('(pointer:fine)').matches) {
    const cursor = $('#cursor');
    document.addEventListener('pointermove',e => {
      cursor.style.opacity = e.target.closest('input,textarea') ? 0 : 1;
      cursor.classList.toggle('active',!!e.target.closest('a,button,img'));
      cursor.style.transform = 'translate('+e.clientX+'px,'+e.clientY+'px)';
    });
    document.documentElement.onpointerleave = () => cursor.style.opacity = 0;
    all('.pill,.art,.row').forEach(el => {
      el.onpointermove = e => {
        const rect = el.getBoundingClientRect();
        const x = (e.clientX-rect.left)/rect.width-.5, y = (e.clientY-rect.top)/rect.height-.5;
        gsap.to(el,el.matches('.pill') ? {x:x*18,y:y*12,duration:.3} :
          {rotationX:-y*4,rotationY:x*4,transformPerspective:900,duration:.35});
      };
      el.onpointerleave = () => gsap.to(el,{x:0,y:0,rotationX:0,rotationY:0,duration:.4});
    });
  }
}

// Local files cannot rely on cross-document View Transitions.
if (motion && location.protocol === 'file:') {
  document.body.animate([{opacity:0},{opacity:1}],210);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href$=".html"]');
    if (!link || event.defaultPrevented || event.button || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.body.animate([{opacity:1},{opacity:0}],210).finished
      .then(() => location.assign(link.href));
  });
}

// Static contact options. Neither action sends data to a server.
const contact = $('#contact-form');
if (contact) {
  const notice = $('#notice');
  contact.onsubmit = event => {
    event.preventDefault();
    const {name,email,message} = Object.fromEntries(new FormData(contact));
    const subject = encodeURIComponent('Portfolio inquiry from ' + name);
    const body = encodeURIComponent(message + '\n\n' + name + '\n' + email);
    notice.textContent = 'Send the draft in your email app. If it did not open, email ' + contact.action.slice(7) + '.';
    location.href = contact.action + '?subject=' + subject + '&body=' + body;
  };
  $('#save').onclick = () => {
    if (!contact.reportValidity()) return;
    try {
      const entries = JSON.parse(localStorage.getItem('roja.messages') || '[]');
      entries.push({...Object.fromEntries(new FormData(contact)), created:new Date().toISOString()});
      localStorage.setItem('roja.messages', JSON.stringify(entries));
      notice.textContent = 'Saved in this browser only. Your message has not been sent.';
    } catch {
      notice.textContent = 'This browser could not save your message. Try opening your email app.';
    }
  };
}
