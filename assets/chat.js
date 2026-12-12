/* Защита Труда — чат-помощник.
   Сейчас работает в ДЕМО-режиме: ответы подбираются по ключевым словам из каталога (bot-data.json).
   Когда появится ключ нейросети, достаточно указать ENDPOINT (например "/ztrud/chat.php"):
   тогда вопросы будут уходить на сервер, а заявки и окно останутся теми же. */
(function () {
  "use strict";
  var ENDPOINT = ""; // "" — демо-режим
  var me = document.currentScript;
  var V = (me && me.getAttribute("data-v")) || "";
  var KEY = "zt-chat";
  var DATA = null, P = {}, busy = false;
  var state = { msgs: [], phoneAsked: false, sent: false };

  try { var saved = JSON.parse(sessionStorage.getItem(KEY)); if (saved && saved.msgs) state = saved; } catch (e) {}
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function goal(name) { if (window.ym) { try { window.ym(89452887, "reachGoal", name); } catch (e) {} } }

  // ---------- текущий товар (если открыта карточка товара)
  var m = location.pathname.match(/\/catalog\/product\/(\d+)\.html/);
  var pageId = m ? parseInt(m[1], 10) : 0;

  // ---------- разметка
  var ICON_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/></svg>';
  var ICON_SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7z"/></svg>';
  var launcher = document.createElement("button");
  launcher.className = "zc-launch";
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Открыть ИИ-помощь");
  launcher.setAttribute("aria-expanded", "false");
  launcher.innerHTML = '<span class="zc-launch__ic">' + ICON_CHAT + '</span><span class="zc-launch__txt">ИИ-помощь</span><span class="zc-launch__dot" aria-hidden="true"></span>';

  var panel = document.createElement("section");
  panel.className = "zc";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Чат с помощником");
  panel.innerHTML =
    '<header class="zc__head">' +
      '<span class="zc__ava" aria-hidden="true">' + ICON_CHAT + '</span>' +
      '<span class="zc__who"><b>Помощник «Защиты Труда»</b><small><i></i>онлайн · ' + (ENDPOINT ? "ИИ-консультант" : "демо-версия") + '</small></span>' +
      '<button class="zc__x" type="button" aria-label="Закрыть чат">×</button>' +
    '</header>' +
    '<div class="zc__log" role="log" aria-live="polite"></div>' +
    '<div class="zc__chips"></div>' +
    '<form class="zc__form" autocomplete="off">' +
      '<input class="zc__in ym-disable-keys" type="text" name="q" maxlength="500" placeholder="Напишите вопрос…" aria-label="Ваш вопрос">' +
      '<button class="zc__send" type="submit" aria-label="Отправить">' + ICON_SEND + '</button>' +
    '</form>' +
    '<label class="zc__ok"><input type="checkbox" class="zc__ok-box"> <span>Даю <a href="/ztrud/soglasie.html" target="_blank">согласие на обработку персональных данных</a>, если оставлю телефон в чате</span></label>';
  document.body.appendChild(panel);
  document.body.appendChild(launcher);

  var log = panel.querySelector(".zc__log");
  var chipsBox = panel.querySelector(".zc__chips");
  var form = panel.querySelector(".zc__form");
  var input = panel.querySelector(".zc__in");
  var okBox = panel.querySelector(".zc__ok-box");
  okBox.checked = !!state.consent;

  // ---------- вывод сообщений
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(s) { // **жирный**, [текст](/ссылка), переносы строк
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\(((?:\/|https:\/\/|tel:|mailto:)[^)\s]*)\)/g, function (_, t, u) {
        var ext = u.indexOf("https://") === 0 ? ' target="_blank" rel="noopener"' : "";
        return '<a href="' + u + '"' + ext + ">" + t + "</a>";
      })
      .replace(/\n/g, "<br>");
  }
  function card(id) {
    var p = P[id]; if (!p) return "";
    return '<a class="zc-card" href="' + p.u + '"><img src="' + p.img + '" alt="" loading="lazy" width="64" height="48">' +
      '<span><small>' + esc(p.cat) + '</small><b>' + esc(p.t) + '</b><em>Цена по запросу</em></span></a>';
  }
  function render(msg) {
    var el = document.createElement("div");
    el.className = "zc-msg zc-msg--" + msg.r;
    var html = '<div class="zc-msg__bubble">' + fmt(msg.t) + "</div>";
    if (msg.p && msg.p.length) html += '<div class="zc-msg__cards">' + msg.p.map(card).join("") + "</div>";
    el.innerHTML = html;
    log.appendChild(el);
    return el;
  }
  function scroll(el) { // длинный ответ показываем с начала, короткий — просто прокручиваем вниз
    if (el && el.offsetHeight > log.clientHeight - 40) log.scrollTop = el.offsetTop - 12;
    else log.scrollTop = log.scrollHeight;
  }
  function setChips(list) {
    chipsBox.innerHTML = "";
    (list || []).forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "zc-chip"; b.textContent = c;
      b.addEventListener("click", function () { ask(c); });
      chipsBox.appendChild(b);
    });
  }
  function push(msg) { state.msgs.push(msg); if (state.msgs.length > 60) state.msgs = state.msgs.slice(-60); save(); scroll(render(msg)); }
  function botSay(ans) {
    var typing = document.createElement("div");
    typing.className = "zc-msg zc-msg--b zc-typing";
    typing.innerHTML = '<div class="zc-msg__bubble"><i></i><i></i><i></i></div>';
    log.appendChild(typing); scroll();
    var delay = Math.min(450 + ans.t.length * 6, 1400);
    setTimeout(function () {
      typing.remove();
      push({ r: "b", t: ans.t, p: ans.p || [] });
      state.chips = ans.c || DEFAULT_CHIPS; save();
      setChips(state.chips);
      busy = false;
    }, delay);
  }

  // ---------- демо-«мозг»: ключевые слова + поиск по каталогу
  var DEFAULT_CHIPS = ["Подобрать систему выравнивания", "Шпатель для затирки швов", "Условия опта", "Узнать цену"];
  function norm(s) { return String(s).toLowerCase().replace(/ё/g, "е"); }
  function has(q, re) { return re.test(q); }
  function ids(list) { return list.filter(function (i) { return P[i]; }); }

  function search(q) {
    var words = q.split(/[^a-zа-я0-9,]+/).filter(function (w) { return w.length > 2 || /^\d+$/.test(w); });
    var scored = DATA.products.map(function (p) {
      var s = 0;
      words.forEach(function (w) {
        var stem = w.length > 5 ? w.slice(0, w.length - 2) : w;
        if (p.kw.indexOf(stem) >= 0) s += /^\d+$/.test(w) ? 2 : 1;
      });
      return { id: p.id, s: s };
    }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
    if (!scored.length) return [];
    var top = scored[0].s;
    return scored.filter(function (x) { return x.s >= Math.max(1, top - 1); }).slice(0, 4).map(function (x) { return x.id; });
  }

  function leadAsk(prefix) {
    state.phoneAsked = true;
    return { t: (prefix ? prefix + "\n\n" : "") + "Оставьте, пожалуйста, номер телефона прямо здесь в чате и отметьте галочку согласия под полем ввода — менеджер перезвонит в рабочее время (" + DATA.hours + ") и всё рассчитает.",
      c: ["Написать в WhatsApp", "Лучше позвоню сам"] };
  }

  function brain(raw) {
    var q = norm(raw);
    var digits = raw.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 12 && /[\d\s()+-]{10,}/.test(raw)) return { lead: true };

    if (has(q, /whatsapp|ватсап|вотсап|воцап/)) return { t: "Напишите нам в WhatsApp: [" + DATA.phone2 + "](https://wa.me/" + DATA.wa + ") — отвечаем в рабочее время." };
    if (has(q, /оставить (телефон|номер)|перезвон|обратн.* звон|заказать звонок/)) return leadAsk("");
    if (has(q, /позвоню сам|позвонить|телефон|контакт|связат|почт|e-?mail/)) return { t: "Наши контакты:\n📞 [" + DATA.phone + "](tel:" + DATA.phone_tel + ")\n💬 WhatsApp: [" + DATA.phone2 + "](https://wa.me/" + DATA.wa + ")\n✉️ [" + DATA.email + "](mailto:" + DATA.email + ")\n🕘 " + DATA.hours };
    if (has(q, /^(привет|здравств|добр(ый|ое|ого)|хай|hello)/)) return { t: "Здравствуйте! Подскажу по шпателям, системам выравнивания плитки, лоткам для метизов и условиям сотрудничества. Что вас интересует?" };
    if (has(q, /спасибо|благодар/)) return { t: "Пожалуйста! Если появятся вопросы — пишите, я здесь." };
    if (has(q, /этот товар|этого товара|этот|про него/) && pageId && P[pageId]) return leadAsk("Вы смотрите **" + P[pageId].t + "**. Цену и наличие сообщит менеджер — они зависят от объёма заказа.");
    if (has(q, /цен|стоим|сколько стоит|прайс|почем|дорог|дешев/)) return leadAsk("Цены зависят от объёма: для оптовых покупателей действуют специальные условия, прайс-лист высылаем по запросу.");
    if (has(q, /образ/)) return { t: "Да, мы высылаем **образцы продукции**, чтобы вы оценили качество до заключения договора.", c: ["Оставить телефон", "Условия опта"] };
    if (has(q, /опт|партия|партии|дилер|дистриб|сотрудни|магазин|закупк|поставк|договор/)) return { t: "Работаем с оптовыми покупателями напрямую, **без посредников**:\n• продукция с собственного производства в Ростовской области;\n• высылаем образцы;\n• доставка по всей России;\n• работа по договору, открытая ценовая политика.\nПодробнее — на странице [Оптовикам](/ztrud/optovikam.html).", c: ["Узнать цену", "Оставить телефон", "Доставка"] };
    if (has(q, /достав|отгруз|отправ|транспорт|сдэк|курьер/)) return { t: "Доставляем **по всей России** — собственной службой доставки или через сеть наших дистрибьюторов. Сроки и стоимость зависят от города и объёма — их уточнит менеджер.", c: ["Оставить телефон", "Где вы находитесь?"] };
    if (has(q, /адрес|где вы|находит|офис|склад|самовывоз|производств[оа] где|приехать/)) return { t: "📍 Офис: " + DATA.office + "\n🏭 Производство: " + DATA.factory + "\n🕘 " + DATA.hours + "\nКарта — на странице [Контакты](/ztrud/contacts.html)." };
    if (has(q, /гранул|вторичн|переработ|сырь/)) return { t: "Мы также производим **вторичную полимерную гранулу** — это экономия на сырье без потери качества. Подробности — на странице [Вторичная гранула](/ztrud/granula.html).", c: ["Узнать цену", "Оставить телефон"] };
    if (has(q, /производ|китай|росси|сами делаете|качеств|гаранти/)) return { t: "Мы — **российский производитель с 2011 года**, всё делаем на собственном производстве в Ростовской области. Поэтому контролируем качество и можем предложить честные цены без посредников." };

    if (has(q, /свп|выравн|клин|зажим|плитк|керамогранит|кафел/)) {
      var wedge = has(q, /клин/), clamp = has(q, /зажим/), set = has(q, /набор|систем|свп|выравн|плитк|кафел|керамогранит/);
      if (wedge && !clamp && !set) return { t: "Клинья отдельно — упаковки **50 и 250 шт**. Они **многоразовые**: после высыхания клея легко снимаются и используются снова.", p: ids([33, 35]), c: ["Зажимы отдельно", "Наборы зажимы + клинья", "Узнать цену"] };
      if (clamp && !wedge && !set) return { t: "Зажимы отдельно — упаковки **100 и 500 шт**:", p: ids([34, 36]), c: ["Клинья отдельно", "Наборы зажимы + клинья", "Узнать цену"] };
      return { t: "Система выравнивания плитки (СВП) состоит из **зажима и клина**. Основа зажимает углы четырёх плиток сразу и даёт ровный шов. Подходит для плитки на полу и стенах **толщиной от 6 до 12 мм**.\n\nДля старта возьмите набор «зажимы + клинья». Клинья многоразовые, а зажимы и клинья можно докупать отдельно:", p: ids([37, 38, 39]), c: ["Сколько нужно на мою площадь?", "Зажимы отдельно", "Клинья отдельно", "Узнать цену"] };
    }
    if (has(q, /площад|сколько нужно|м2|м²|квадрат|расчет|посчита/)) return leadAsk("Количество зажимов зависит от размера плитки и площади — менеджер посчитает точно под ваш объект.");
    if (has(q, /обо[иеяю]|прижим|разглаж|пузыр/)) return { t: "Для обоев — **прижимной шпатель 280 мм** из гибкого прочного пластика: быстро разглаживает полотно без складок и пузырей.", p: ids([26, 27]) };
    if (has(q, /шпател|затир|шов|швов|шпакл|силикон|герметик|резин/)) {
      var mm = q.match(/(\d{2,3})\s*мм/);
      if (mm) {
        var re = new RegExp("(^|[^\\d])" + mm[1] + " мм");
        var hit = DATA.products.filter(function (p) { return p.id < 26 && re.test(p.kw); }).map(function (p) { return p.id; });
        if (hit.length) return { t: "Вот что есть с шириной " + mm[1] + " мм:", p: hit.slice(0, 4) };
      }
      if (has(q, /силикон|герметик|сердеч/)) return { t: "Для силикона и затирки швов удобен шпатель **«Сердечко» 90 мм**:", p: ids([25]) };
      return { t: "Резиновые шпатели для затирки швов и финишной шпаклёвки — ширина **40, 60, 80, 100, 150 и 180 мм**. Белая резина не оставляет следов. Самое популярное — набор 40-60-80 мм:", p: ids([16, 17, 18, 25]), c: ["Шпатель 100 мм", "Для обоев", "Узнать цену"] };
    }
    if (has(q, /лоток|лотк|метиз|крепеж|саморез|болт|хранен|органайзер/)) return { t: "Лотки для метизов — три размера. Ставятся друг на друга в устойчивую этажерку или навешиваются на настенные планки:", p: ids([28, 29, 30]) };
    if (has(q, /присоск|стекл|зеркал|перенос/)) return { t: "**Вакуумная присоска** — для переноски и удержания стекла, зеркал, плитки и других гладких поверхностей:", p: ids([31]) };
    if (has(q, /колен|наколен/)) return { t: "**Наколенники** с ударопрочными пластиковыми чашками — для работы на коленях (укладка плитки, пола). В комплекте 2 шт.", p: ids([32]) };
    if (has(q, /каталог|ассортимент|что (у вас )?есть|что продаете|товар/)) return { t: "У нас 6 групп товаров: резиновые и прижимные шпатели, системы выравнивания плитки, лотки для метизов, вакуумная присоска и наколенники. Весь список — в [каталоге](/ztrud/catalog.html).", c: DEFAULT_CHIPS };

    var found = search(q);
    if (found.length) return { t: "Вот что нашёл в каталоге:", p: found };
    return { t: "Я пока демо-версия помощника и могу не понять сложный вопрос 🙂 Задайте его менеджеру — он ответит точно:", c: ["Оставить телефон", "Написать в WhatsApp", "Каталог"] };
  }

  // ---------- заявка из чата
  function transcript() {
    return state.msgs.slice(-20).map(function (x) { return (x.r === "u" ? "Клиент: " : "Помощник: ") + x.t.replace(/\*\*|\[|\]\([^)]*\)/g, ""); }).join("\n");
  }
  function sendLead(raw) {
    var d = raw.replace(/\D/g, "");
    if (d.length === 10) d = "7" + d;
    if (d.charAt(0) === "8") d = "7" + d.slice(1);
    var phone = "+" + d.slice(0, 1) + " (" + d.slice(1, 4) + ") " + d.slice(4, 7) + "-" + d.slice(7, 9) + "-" + d.slice(9, 11);
    var nameM = raw.match(/(?:меня зовут|(?:^|\s)я\s*[-—]?)\s+([А-ЯЁA-Z][а-яёa-z]+)/);
    var ok = { t: "Спасибо! Записал номер **" + phone + "**. Менеджер перезвонит в рабочее время (" + DATA.hours + "). Пока можете посмотреть [каталог](/ztrud/catalog.html).", c: ["Каталог", "Условия опта"] };
    var local = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
    if (local) { // на компьютере нет PHP — показываем, как будет на сайте
      ok.t += "\n\n(Демо: на настоящем сайте заявка вместе с перепиской уйдёт на " + DATA.email + ")";
      state.sent = true; goal("chat_lead"); return botSay(ok);
    }
    var fd = new FormData();
    fd.append("name", nameM ? nameM[1] : "");
    fd.append("phone", phone);
    fd.append("product", pageId && P[pageId] ? "Чат: " + P[pageId].t : "Заявка из чата");
    fd.append("message", transcript());
    fd.append("page", location.pathname);
    fd.append("website", "");
    fd.append("consent", "1");
    fetch("/ztrud/send.php", { method: "POST", body: fd })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error("fail");
        state.sent = true; goal("chat_lead"); botSay(ok);
      })
      .catch(function () {
        botSay({ t: "Не получилось отправить номер автоматически 😔 Позвоните нам: [" + DATA.phone + "](tel:" + DATA.phone_tel + ") или напишите в [WhatsApp](https://wa.me/" + DATA.wa + ")." });
      });
  }

  // ---------- вопрос пользователя
  function ask(text) {
    text = String(text || "").trim();
    if (!text || busy || !DATA) return;
    busy = true;
    setChips([]);
    push({ r: "u", t: text });
    if (text === "Каталог") { location.href = "/ztrud/catalog.html"; return; }
    if (text === "Написать в WhatsApp") { window.open("https://wa.me/" + DATA.wa + "?text=" + encodeURIComponent("Здравствуйте! Пишу из чата на сайте ztrud.ru. " + lastQuestion()), "_blank", "noopener"); goal("whatsapp"); }
    if (ENDPOINT) return askServer(text);
    var ans = brain(text);
    if (ans.lead) {
      if (okBox.checked) return sendLead(text);
      state.pending = text; save(); // без согласия номер никуда не уходит
      okBox.parentNode.classList.add("is-need");
      return botSay({ t: "Чтобы я передал номер менеджеру, отметьте, пожалуйста, галочку **«Даю согласие на обработку персональных данных»** под полем ввода — и заявка сразу уйдёт." });
    }
    if (text === "Наборы зажимы + клинья") ans = brain("система выравнивания");
    if (text === "Шпатель 100 мм") ans = brain("шпатель 100 мм");
    if (text === "Для обоев") ans = brain("обои");
    if (text === "Где вы находитесь?") ans = brain("адрес");
    botSay(ans);
  }
  function lastQuestion() {
    for (var i = state.msgs.length - 1; i >= 0; i--) {
      var t = state.msgs[i].t;
      if (state.msgs[i].r === "u" && ["Написать в WhatsApp", "Оставить телефон"].indexOf(t) < 0) return "Вопрос: " + t;
    }
    return "";
  }
  function askServer(text) { // будущий режим с нейросетью
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: state.msgs.slice(-12).map(function (x) { return { role: x.r === "u" ? "user" : "assistant", text: x.t }; }), page: location.pathname }) })
      .then(function (r) { return r.json(); })
      .then(function (res) { if (!res || !res.text) throw new Error("fail"); botSay({ t: res.text, p: res.products || [], c: res.chips }); })
      .catch(function () { botSay(brain(text)); });
  }

  // ---------- открыть / закрыть
  function greet() {
    var t = "Здравствуйте! 👋 Я помощник компании «Защита Труда» — российского производителя инструмента для отделочных работ.\nПодскажу по товарам, помогу подобрать и передам заявку менеджеру.";
    var c = DEFAULT_CHIPS;
    if (pageId && P[pageId]) { t += "\n\nВижу, вы смотрите **" + P[pageId].t + "**. Есть вопрос по этому товару?"; c = ["Узнать цену на этот товар"].concat(DEFAULT_CHIPS.slice(0, 3)); }
    push({ r: "b", t: t }); state.chips = c; save(); setChips(c);
  }
  function open() {
    panel.hidden = false;
    document.body.classList.add("chat-open");
    launcher.setAttribute("aria-expanded", "true");
    load(function () {
      if (!log.children.length) { state.msgs.forEach(render); }
      if (!state.msgs.length) greet(); else setChips(state.chips || DEFAULT_CHIPS);
      scroll();
    });
    goal("chat_open");
    if (window.matchMedia("(min-width: 601px)").matches) setTimeout(function () { input.focus(); }, 50);
  }
  function close() {
    panel.hidden = true;
    document.body.classList.remove("chat-open");
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }
  function load(cb) {
    if (DATA) return cb();
    fetch("/ztrud/assets/bot-data.json?v=" + V).then(function (r) { return r.json(); }).then(function (d) {
      DATA = d; d.products.forEach(function (p) { P[p.id] = p; }); cb();
    }).catch(function () {
      log.innerHTML = '<div class="zc-msg zc-msg--b"><div class="zc-msg__bubble">Чат временно недоступен. Позвоните нам: <a href="tel:+74957712343">+7 (495) 771-23-43</a></div></div>';
    });
  }

  launcher.addEventListener("click", function () { if (panel.hidden) open(); else close(); });
  panel.querySelector(".zc__x").addEventListener("click", close);
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !panel.hidden) close(); });
  form.addEventListener("submit", function (ev) { ev.preventDefault(); var v = input.value; input.value = ""; ask(v); });
  okBox.addEventListener("change", function () {
    state.consent = okBox.checked;
    okBox.parentNode.classList.remove("is-need");
    if (okBox.checked && state.pending && !busy) { var t = state.pending; state.pending = ""; busy = true; sendLead(t); }
    save();
  });
  if (state.msgs.length) launcher.classList.add("is-seen");
  // через 25 секунд на странице мягко показываем подпись у кнопки
  setTimeout(function () { if (panel.hidden && !state.msgs.length) launcher.classList.add("is-hint"); }, 25000);
})();
