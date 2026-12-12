/* Защита Труда — скрипты сайта (без библиотек) */
(function () {
  "use strict";
  var body = document.body;

  // Год в подвале
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // ----- Мобильное меню
  var burger = document.querySelector(".burger");
  function closeMenu() { body.classList.remove("menu-open"); if (burger) burger.setAttribute("aria-expanded", "false"); }
  if (burger) {
    burger.addEventListener("click", function () {
      var open = body.classList.toggle("menu-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    });
    document.querySelectorAll(".nav a").forEach(function (a) { a.addEventListener("click", closeMenu); });
    window.addEventListener("resize", function () { if (window.innerWidth > 900) closeMenu(); });
  }

  // ----- Окно «Заказать звонок»
  var modal = document.getElementById("modal-callback");
  var lastFocus = null;
  function openModal(product) {
    if (!modal) return;
    closeMenu();
    lastFocus = document.activeElement;
    var form = modal.querySelector("form");
    form.querySelector("[name=product]").value = product || "";
    var tag = modal.querySelector(".modal__product");
    if (product) {
      if (!tag) { tag = document.createElement("p"); tag.className = "modal__product"; form.parentNode.insertBefore(tag, form); }
      tag.textContent = product;
      modal.querySelector(".modal__title").textContent = "Узнать цену";
    } else {
      if (tag) tag.remove();
      modal.querySelector(".modal__title").textContent = "Заказать обратный звонок";
    }
    modal.hidden = false;
    body.style.overflow = "hidden";
    setTimeout(function () { var f = form.querySelector("[name=name]"); if (f) f.focus(); }, 30);
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  document.querySelectorAll("[data-modal]").forEach(function (b) {
    b.addEventListener("click", function (ev) { ev.preventDefault(); openModal(b.getAttribute("data-product")); });
  });
  if (modal) {
    modal.addEventListener("click", function (ev) { if (ev.target === modal || ev.target.hasAttribute("data-close")) closeModal(); });
  }

  // ----- Маска телефона
  function formatPhone(v) {
    var d = v.replace(/\D/g, "");
    if (d.charAt(0) === "8") d = "7" + d.slice(1);
    if (d && d.charAt(0) !== "7") d = "7" + d;
    d = d.slice(0, 11);
    if (!d) return "";
    var r = "+7";
    if (d.length > 1) r += " (" + d.slice(1, 4);
    if (d.length >= 4) r += ")";
    if (d.length > 4) r += " " + d.slice(4, 7);
    if (d.length > 7) r += "-" + d.slice(7, 9);
    if (d.length > 9) r += "-" + d.slice(9, 11);
    return r;
  }
  document.querySelectorAll("input[type=tel]").forEach(function (inp) {
    inp.addEventListener("input", function (ev) {
      inp.classList.remove("is-invalid");
      if (ev.inputType && ev.inputType.indexOf("delete") === 0) return; // не мешаем стирать
      inp.value = formatPhone(inp.value);
    });
    inp.addEventListener("blur", function () { if (inp.value.replace(/\D/g, "").length <= 1) inp.value = ""; });
  });

  // ----- Отправка заявок
  document.querySelectorAll("form.form").forEach(function (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var phone = form.querySelector("[name=phone]");
      var status = form.querySelector(".form__status");
      var btn = form.querySelector("[type=submit]");
      status.className = "form__status";
      if (phone.value.replace(/\D/g, "").length < 11) {
        phone.classList.add("is-invalid");
        status.textContent = "Укажите номер телефона полностью.";
        status.classList.add("is-err");
        phone.focus();
        return;
      }
      var agree = form.querySelector("[name=consent]");
      if (agree && !agree.checked) {
        agree.parentNode.classList.add("is-need");
        status.textContent = "Отметьте галочку согласия на обработку персональных данных.";
        status.classList.add("is-err");
        agree.focus();
        return;
      }
      var data = new FormData(form);
      data.append("page", location.pathname);
      btn.disabled = true;
      var oldText = btn.textContent;
      btn.textContent = "Отправляем…";
      fetch(form.action, { method: "POST", body: data })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.ok) throw new Error("fail");
          form.reset();
          status.textContent = "Спасибо! Заявка отправлена — мы скоро свяжемся с вами.";
          status.classList.add("is-ok");
          if (window.ym) { try { window.ym(89452887, "reachGoal", "lead"); } catch (e) {} }
        })
        .catch(function () {
          status.innerHTML = 'Не получилось отправить заявку. Позвоните нам: <a href="tel:+74957712343">+7 (495) 771-23-43</a> или напишите на <a href="mailto:info@ztrud.ru">info@ztrud.ru</a>.';
          status.classList.add("is-err");
        })
        .then(function () { btn.disabled = false; btn.textContent = oldText; });
    });
  });

  document.addEventListener("change", function (ev) {
    if (ev.target.name === "consent" && ev.target.checked) ev.target.parentNode.classList.remove("is-need");
  });

  // ----- Плашка о cookie: показываем, пока посетитель не нажал «Понятно»
  var ck = document.getElementById("cookie-note");
  if (ck) {
    var seen = false;
    try { seen = localStorage.getItem("zt-cookie") === "1"; } catch (e) {}
    if (!seen) ck.hidden = false;
    ck.querySelector("[data-cookie-ok]").addEventListener("click", function () {
      ck.hidden = true;
      try { localStorage.setItem("zt-cookie", "1"); } catch (e) {}
    });
  }

  // ----- Галерея товара
  var gal = document.querySelector(".gal");
  var lb = document.getElementById("lightbox");
  if (gal && lb) {
    var list = [];
    try { list = JSON.parse(gal.getAttribute("data-gallery")) || []; } catch (e) {}
    var current = 0;
    var mainImg = gal.querySelector(".gal__main img");
    var thumbs = gal.querySelectorAll(".gal__thumb");
    var lbImg = lb.querySelector(".lb__img");
    function show(i) {
      current = (i + list.length) % list.length;
      mainImg.src = list[current];
      thumbs.forEach(function (t, k) { t.classList.toggle("is-active", k === current); });
      if (!lb.hidden) lbImg.src = list[current];
    }
    thumbs.forEach(function (t, k) { t.addEventListener("click", function () { show(k); }); });
    function openLb() { lbImg.src = list[current]; lbImg.alt = mainImg.alt; lb.hidden = false; body.style.overflow = "hidden"; }
    function closeLb() { lb.hidden = true; body.style.overflow = ""; }
    gal.querySelector("[data-lb-open]").addEventListener("click", openLb);
    lb.addEventListener("click", function (ev) {
      if (ev.target === lb || ev.target.hasAttribute("data-lb-close")) closeLb();
      else if (ev.target.hasAttribute("data-lb-prev")) show(current - 1);
      else if (ev.target.hasAttribute("data-lb-next")) show(current + 1);
    });
    var single = list.length < 2;
    lb.querySelectorAll(".lb__nav").forEach(function (b) { b.hidden = single; });
    document.addEventListener("keydown", function (ev) {
      if (lb.hidden) return;
      if (ev.key === "ArrowLeft") show(current - 1);
      if (ev.key === "ArrowRight") show(current + 1);
    });
    var lbClose = closeLb;
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") lbClose(); });
  }

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { closeModal(); closeMenu(); }
  });

  // ----- Плавное появление блоков при прокрутке
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && "IntersectionObserver" in window) {
    var groups = [".sgrid", ".pgrid", ".feats", ".steps", ".hero__tiles", ".stats"];
    var singles = document.querySelectorAll(".sec__head, .cat-group__head, .cta, .about-teaser > *, .cbox, .contacts-strip > *, .prose, .aside-card, .eco-card--big, .howbuy, .spec, .seo-text");
    var targets = [];
    groups.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (g) {
        Array.prototype.forEach.call(g.children, function (el, i) {
          el.style.setProperty("--d", (Math.min(i, 7) * 70) + "ms");
          targets.push(el);
        });
      });
    });
    Array.prototype.forEach.call(singles, function (el) { targets.push(el); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    targets.forEach(function (el) {
      // то, что уже видно при загрузке, не прячем
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  // ----- Набегающие цифры («10 млн», «с 2011», «более 10»)
  var nums = document.querySelectorAll(".stat b");
  if (nums.length && "IntersectionObserver" in window) {
    var countIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        countIo.unobserve(en.target);
        var el = en.target, text = el.textContent, m = text.match(/\d+/);
        if (!m || reduce || parseInt(m[0], 10) > 1900) return; // год не «прокручиваем», иначе мелькает неверный год
        var to = parseInt(m[0], 10), from = 0;
        var start = null, dur = 1400;
        function step(t) {
          if (!start) start = t;
          var p = Math.min((t - start) / dur, 1), k = 1 - Math.pow(1 - p, 3);
          el.textContent = text.replace(m[0], String(Math.round(from + (to - from) * k)));
          if (p < 1) requestAnimationFrame(step);
        }
        el.textContent = text.replace(m[0], String(from));
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    nums.forEach(function (n) { countIo.observe(n); });
  }

  // ----- Подсветка точек фона у курсора (первый экран и шапки страниц)
  document.querySelectorAll(".hero, .phead").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (e.clientX - r.left) + "px");
      el.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
    el.addEventListener("pointerleave", function () { el.style.removeProperty("--mx"); el.style.removeProperty("--my"); });
  });
  try { localStorage.removeItem("ztrud-bg"); } catch (e) {}
  // ----- Кнопка WhatsApp: прячем, когда открыто меню или окно заявки
  var wa = document.querySelector(".wa-float");
  if (wa) {
    wa.addEventListener("click", function () { if (window.ym) { try { window.ym(89452887, "reachGoal", "whatsapp"); } catch (e) {} } });
  }
})();
