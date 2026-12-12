/* 3D-модель на главной: набор резиновых шпателей 40/60/80 мм.
   Форма шпателя рисуется в коде (по фото товара), библиотека — three.js r128.
   Если WebGL нет или скрипт не загрузился — остаются обычные фото товаров. */
(function () {
  "use strict";
  var box = document.querySelector(".hero__3d");
  var hero = document.querySelector(".hero");
  if (!box || !hero) return;

  function webglOk() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { return false; }
  }
  if (!webglOk()) return;

  // three.js грузим после загрузки страницы, чтобы не тормозить первый показ
  function loadThree(cb) {
    if (window.THREE) return cb();
    var s = document.createElement("script");
    s.src = box.getAttribute("data-three");
    s.onload = cb;
    document.head.appendChild(s);
  }
  function start() {
    // ждём шрифт для надписей на шпателях, но не дольше 0,6 с
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var done = false;
    function go() { if (done) return; done = true; loadThree(init); }
    fonts.then(go);
    setTimeout(go, 600);
  }
  // не ждём полной загрузки страницы (карта Яндекса внизу грузится долго) — стартуем чуть позже показа
  setTimeout(start, 150);

  function init() {
    var THREE = window.THREE;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var canvas = box.querySelector("canvas");
    var tip = box.querySelector(".hero__3d-tip");
    var hint = box.querySelector(".hero__3d-hint");
    if (hint && window.matchMedia && window.matchMedia("(hover: none)").matches) {
      hint.lastChild.textContent = " Крутите пальцем";
    }

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, 1, 10, 2000);

    // ----- Свет
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8f80b8, 0.42));
    var key = new THREE.DirectionalLight(0xffffff, 1.55);
    key.position.set(30, 320, 70);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -220; key.shadow.camera.right = 220;
    key.shadow.camera.top = 220; key.shadow.camera.bottom = -220;
    key.shadow.camera.near = 50; key.shadow.camera.far = 700;
    key.shadow.radius = 6;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0x9b6cff, 1.1);   // фиолетовый контровой
    rim.position.set(-240, 60, -120);
    scene.add(rim);
    var fill = new THREE.DirectionalLight(0x8fe04f, 0.35); // зелёная подсветка сбоку
    fill.position.set(220, -60, 60);
    scene.add(fill);
    var front = new THREE.DirectionalLight(0xffffff, 0.35); // мягкий фронтальный
    front.position.set(-80, 40, 300);
    scene.add(front);

    // ----- Форма шпателя (вид спереди), размеры в миллиметрах
    function spatulaShape(W) {
      var H = W * 0.85 + 30;
      var hw = W / 2, r = 2.5;
      var b = H * 0.40;            // высота прямой части лезвия
      var nx = hw * 0.62;          // «талия»
      var tx = hw * 0.74;          // ширина ручки
      var R = Math.min(tx * 0.42, 16); // скругление плеч
      var s = new THREE.Shape();
      s.moveTo(-hw + r, 0);
      s.lineTo(hw - r, 0);
      s.quadraticCurveTo(hw, 0, hw, r);
      s.lineTo(hw, b);
      s.bezierCurveTo(hw, b + H * 0.10, nx, b + H * 0.06, nx, b + H * 0.17);
      s.bezierCurveTo(nx, b + H * 0.25, tx, b + H * 0.25, tx, b + H * 0.34);
      s.lineTo(tx, H - R);
      s.quadraticCurveTo(tx, H, tx - R, H);
      s.quadraticCurveTo(0, H - R * 0.35, -tx + R, H);   // лёгкая ложбинка сверху
      s.quadraticCurveTo(-tx, H, -tx, H - R);
      s.lineTo(-tx, b + H * 0.34);
      s.bezierCurveTo(-tx, b + H * 0.25, -nx, b + H * 0.25, -nx, b + H * 0.17);
      s.bezierCurveTo(-nx, b + H * 0.06, -hw, b + H * 0.10, -hw, b);
      s.lineTo(-hw, r);
      s.quadraticCurveTo(-hw, 0, -hw + r, 0);
      var hole = new THREE.Path();
      var hr = W * 0.075 + 3;
      hole.absarc(0, H - R * 0.95 - 2, hr, 0, Math.PI * 2, true);
      s.holes.push(hole);
      return { shape: s, H: H };
    }

    // Надпись «80 ММ» и прямоугольное углубление — как на настоящем шпателе
    function decalTexture(W, dark) {
      var c = document.createElement("canvas");
      c.width = 512; c.height = 512;
      var g = c.getContext("2d");
      var ink = dark ? "rgba(255,255,255,0.22)" : "rgba(40,30,70,0.22)";
      var hi = dark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.7)";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "800 92px Manrope, Arial, sans-serif";
      g.fillStyle = hi; g.fillText(W + " ММ", 258, 150);
      g.fillStyle = ink; g.fillText(W + " ММ", 256, 146);
      function rr(x, y, w, h, rad) {
        g.beginPath();
        g.moveTo(x + rad, y); g.lineTo(x + w - rad, y); g.quadraticCurveTo(x + w, y, x + w, y + rad);
        g.lineTo(x + w, y + h - rad); g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
        g.lineTo(x + rad, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rad);
        g.lineTo(x, y + rad); g.quadraticCurveTo(x, y, x + rad, y); g.closePath();
      }
      g.lineWidth = 10;
      g.strokeStyle = hi; rr(96, 290, 324, 110, 26); g.stroke();
      g.strokeStyle = ink; rr(92, 286, 324, 110, 26); g.stroke();
      var t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      return t;
    }

    var MATERIALS = {
      white: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.4, sheen: 0 }),
      black: new THREE.MeshPhysicalMaterial({ color: 0x18181c, roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
      clear: new THREE.MeshPhysicalMaterial({ color: 0x7d3fe8, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.08 })
    };

    // в three.js r128 цвета нужно перевести в линейную гамму, иначе всё выходит бледным
    Object.keys(MATERIALS).forEach(function (k) { MATERIALS[k].color.convertSRGBToLinear(); });

    function makeSpatula(W, kind) {
      var d = spatulaShape(W);
      var depth = 2 + W * 0.02, bevel = 1;
      var geo = new THREE.ExtrudeGeometry(d.shape, { depth: depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 32 });
      geo.center();
      var mesh = new THREE.Mesh(geo, MATERIALS[kind]);
      mesh.castShadow = true;
      var grp = new THREE.Group();
      grp.add(mesh);
      // наклейка с надписью на лицевую сторону
      var size = W * 0.62;
      var dec = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({ map: decalTexture(W, kind === "black"), transparent: true, depthWrite: false })
      );
      dec.position.set(0, d.H * 0.5 - d.H * 0.47, depth / 2 + bevel + 0.05);
      grp.add(dec);
      grp.userData.W = W;
      return grp;
    }

    // ----- Набор из трёх шпателей
    var set = new THREE.Group();
    var items = [
      { W: 40, kind: "clear", x: -78, y: -26, z: 26, label: "Шпатели прозрачные, набор «ЕВРО»", url: "/ztrud/catalog/product/22.html" },
      { W: 60, kind: "black", x: -14, y: -12, z: 4, label: "Шпатели из чёрной резины", url: "/ztrud/catalog/product/17.html" },
      { W: 80, kind: "white", x: 62, y: 4, z: -20, label: "Шпатель 80 мм, белая резина", url: "/ztrud/catalog/product/12.html" }
    ];
    var pickables = [];
    items.forEach(function (it, i) {
      var sp = makeSpatula(it.W, it.kind);
      sp.position.set(it.x, it.y, it.z);
      sp.rotation.z = -0.22;
      sp.rotation.y = 0.42 - i * 0.24;
      sp.rotation.x = -0.12;
      sp.userData.base = { y: it.y, rz: -0.22, ry: sp.rotation.y };
      sp.userData.item = it;
      sp.userData.phase = i * 1.7;
      sp.children[0].userData.root = sp;
      pickables.push(sp.children[0]);
      set.add(sp);
    });
    scene.add(set);

    // ----- Фирменные кубики (как на старом сайте), парят вокруг
    var cubes = [];
    var cubeData = [
      [-115, 60, -40, 9, 0x5abe1b], [105, 80, -60, 12, 0x582ab0], [118, -35, 20, 8, 0x5abe1b],
      [-108, -55, 40, 10, 0x582ab0], [15, 92, -90, 7, 0x5abe1b], [-50, 85, 30, 6, 0x582ab0],
      [85, -70, -30, 6, 0x582ab0], [-128, 5, -70, 7, 0x5abe1b]
    ];
    cubeData.forEach(function (c, i) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(c[3], c[3], c[3]),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(c[4]).convertSRGBToLinear(), roughness: 0.4 }));
      m.position.set(c[0], c[1], c[2]);
      m.rotation.set(i, i * 0.7, i * 0.3);
      m.castShadow = true;
      m.userData.base = c[1];
      m.userData.phase = i * 0.9;
      cubes.push(m);
      scene.add(m);
    });

    // ----- Пол, на который падает мягкая тень
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShadowMaterial({ opacity: 0.09 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -88;
    ground.receiveShadow = true;
    scene.add(ground);

    // ----- Размер и камера
    var w = 0, h = 0;
    function resize() {
      var rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      w = rect.width; h = rect.height;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      var need = 245; // ширина сцены, которая должна поместиться
      var dist = (need / 2) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(camera.aspect, 1.35));
      camera.position.set(0, 45, dist);
      camera.lookAt(0, -2, 0);
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener("resize", resize);

    // ----- Вращение мышкой / пальцем
    var rotY = 0, rotX = 0, velY = 0, dragging = false, moved = 0, lastX = 0, lastY = 0;
    var pointer = new THREE.Vector2(-2, -2), hovered = null;
    var ray = new THREE.Raycaster();
    canvas.addEventListener("pointerdown", function (e) {
      dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
      box.classList.add("is-dragging");
      box.classList.add("was-used");
    });
    window.addEventListener("pointerup", function () { dragging = false; box.classList.remove("is-dragging"); });
    canvas.addEventListener("pointercancel", function () { dragging = false; box.classList.remove("is-dragging"); });
    canvas.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      if (tip) { tip.style.left = (e.clientX - r.left) + "px"; tip.style.top = (e.clientY - r.top) + "px"; }
      if (!dragging) return;
      var dx = e.clientX - lastX, dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      lastX = e.clientX; lastY = e.clientY;
      velY = dx * 0.008;
      rotY += velY;
      rotX = Math.max(-0.35, Math.min(0.5, rotX + dy * 0.004));
    });
    canvas.addEventListener("pointerleave", function () { pointer.set(-2, -2); });
    canvas.addEventListener("click", function () {
      if (moved > 6 || !hovered) return;
      window.location.href = hovered.userData.item.url;
    });

    // ----- Анимация (только когда блок на экране и вкладка активна)
    var visible = true, running = false, t0 = performance.now(), last = t0;
    var io = new IntersectionObserver(function (en) { visible = en[0].isIntersecting; kick(); }, { threshold: 0 });
    io.observe(box);
    document.addEventListener("visibilitychange", kick);

    function kick() {
      if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    }

    var first = true;
    function frame(now) {
      if (!visible || document.hidden) { running = false; return; }
      var dt = Math.min((now - last) / 1000, 0.05); last = now;
      var t = (now - t0) / 1000;

      if (!dragging) {
        velY *= 0.94;
        rotY += velY;
        if (!reduce && Math.abs(velY) < 0.002) {
          // плавно возвращаемся к лёгкому покачиванию (к ближайшему обороту, без раскрутки назад)
          var sway = Math.sin(t * 0.35) * 0.45;
          var target = sway + Math.round((rotY - sway) / (Math.PI * 2)) * Math.PI * 2;
          rotY += (target - rotY) * 0.6 * dt;
        }
        rotX += (0 - rotX) * 1.5 * dt;
      }
      set.rotation.y = rotY;
      set.rotation.x = rotX;

      // парение
      set.children.forEach(function (sp) {
        var b = sp.userData.base, p = sp.userData.phase;
        var k = reduce ? 0 : 1;
        sp.position.y = b.y + Math.sin(t * 0.9 + p) * 4 * k;
        sp.rotation.z = b.rz + Math.sin(t * 0.6 + p) * 0.04 * k;
        var target = sp === hovered ? 1.06 : 1;
        sp.scale.setScalar(sp.scale.x + (target - sp.scale.x) * 8 * dt);
      });
      cubes.forEach(function (c) {
        if (reduce) return;
        c.position.y = c.userData.base + Math.sin(t * 0.8 + c.userData.phase) * 6;
        c.rotation.x += dt * 0.5; c.rotation.y += dt * 0.7;
      });

      // наведение на шпатель — подсказка и ссылка
      ray.setFromCamera(pointer, camera);
      var hit = ray.intersectObjects(pickables, false)[0];
      var now_h = hit ? hit.object.userData.root : null;
      if (now_h !== hovered) {
        hovered = now_h;
        canvas.style.cursor = hovered ? "pointer" : "grab";
        if (tip) {
          tip.textContent = hovered ? hovered.userData.item.label + " →" : "";
          tip.classList.toggle("is-on", !!hovered && !dragging);
        }
      }

      renderer.render(scene, camera);
      if (first) { first = false; hero.classList.add("has-3d"); resize(); }
      requestAnimationFrame(frame);
    }
    kick();
  }
})();
