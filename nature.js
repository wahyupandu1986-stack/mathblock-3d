import * as THREE from 'https://esm.sh/three@0.180.0';

// Everything is generated locally: no external textures, models, or downloads.
export function createNature(scene, renderer) {
  let seed = 8547;
  const rand = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
  const time = { value: 0 };
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const leafGeometry = new THREE.IcosahedronGeometry(1, 1);
  const dummy = new THREE.Object3D();
  const canopies = [], flags = [], clouds = [], birds = [], butterflies = [], waterfalls = [], ponds = [], guides = [], balloons = [];
  const cameraDirection = new THREE.Vector3(), guideDirection = new THREE.Vector3();

  function texture(kind) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const palettes = { grass: ['#668b3c', '#8eaa51', '#4f7836'], dirt: ['#796147', '#8f7352', '#5f4d3e'], rock: ['#777e76', '#929387', '#606963'], stone: ['#c5bea5', '#d8ceb3', '#aca991'], wood: ['#997049', '#b18a59', '#70553e'] };
    const p = palettes[kind]; ctx.fillStyle = p[0]; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 13000; i++) {
      ctx.globalAlpha = 0.12 + rand() * 0.24; ctx.fillStyle = p[i % 3];
      const x = rand() * 512, y = rand() * 512;
      ctx.fillRect(x, y, kind === 'wood' ? 1 + rand() * 3 : 1 + rand() * 5, kind === 'wood' ? 10 + rand() * 95 : 1 + rand() * 5);
    }
    ctx.globalAlpha = 0.2;
    if (kind === 'dirt' || kind === 'rock') {
      for (let i = 0; i < 18; i++) {
        ctx.strokeStyle = p[i % 3]; ctx.lineWidth = 1 + rand() * 5; ctx.beginPath();
        const y = rand() * 512; ctx.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 8);
        ctx.stroke();
      }
    }
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(kind === 'grass' ? 7 : 3, kind === 'wood' ? 1 : 5);
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return map;
  }
  const maps = Object.fromEntries(['grass', 'dirt', 'rock', 'stone', 'wood'].map(k => [k, texture(k)]));
  const mats = {
    grass: new THREE.MeshStandardMaterial({ map: maps.grass, roughness: 1, bumpMap: maps.grass, bumpScale: 0.07 }),
    dirt: new THREE.MeshStandardMaterial({ map: maps.dirt, roughness: 1, bumpMap: maps.dirt, bumpScale: 0.12 }),
    rock: new THREE.MeshStandardMaterial({ map: maps.rock, roughness: 0.95, flatShading: true, bumpMap: maps.rock, bumpScale: 0.15 }),
    stone: new THREE.MeshStandardMaterial({ map: maps.stone, roughness: 0.86, bumpMap: maps.stone, bumpScale: 0.06 }),
    wood: new THREE.MeshStandardMaterial({ map: maps.wood, roughness: 0.87, bumpMap: maps.wood, bumpScale: 0.06 }),
    rope: new THREE.MeshStandardMaterial({ color: 0xb9a17a, roughness: 1 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x73533c, map: maps.wood, roughness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x364947, roughness: 0.63, metalness: 0.35 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffdda2, emissive: 0xffba51, emissiveIntensity: 1.6, roughness: 0.3 }),
    grassBlade: new THREE.MeshStandardMaterial({ color: 0x739448, roughness: 1, side: THREE.DoubleSide }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe9b54b, metalness: 0.72, roughness: 0.24 }),
  };
  mats.grassBlade.onBeforeCompile = shader => {
    shader.uniforms.uWindTime = time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWindTime;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 anchor = vec3(instanceMatrix[3]);
      transformed.x += sin(uWindTime * 1.8 + anchor.x * 0.8 + anchor.z * 0.45) * 0.19 * pow(max(position.y, 0.0), 1.5);
      transformed.z += cos(uWindTime * 1.1 + anchor.z * 0.7) * 0.11 * position.y;
    `);
  };
  function mesh(parent, geometry, mat, pos, scale = [1, 1, 1], cast = true) {
    const object = new THREE.Mesh(geometry, mat); object.position.set(...pos); object.scale.set(...scale);
    object.castShadow = cast; object.receiveShadow = true; parent.add(object); return object;
  }
  const block = (parent, mat, pos, scale, cast = true) => mesh(parent, cube, mat, pos, scale, cast);
  function beam(parent, a, b, radius, mat = mats.bark) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
    const object = mesh(parent, new THREE.CylinderGeometry(radius * 0.75, radius, delta.length(), 7), mat, start.clone().add(end).multiplyScalar(0.5).toArray());
    object.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, delta.normalize()); return object;
  }
  function rock(parent, x, y, z, size = 1) {
    const r = mesh(parent, rockGeometry, mats.rock, [x, y, z], [size * (0.9 + rand() * 0.5), size * 0.7, size]);
    r.rotation.set(rand() * 2, rand() * 6, rand() * 0.5); return r;
  }

  // A physically lit sky gradient, with a small sun disk and a wide warm halo.
  const sunDirection = new THREE.Vector3(-0.45, 0.32, -0.7).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { sunDirection: { value: sunDirection } },
    vertexShader: 'varying vec3 vDirection; void main(){vDirection=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 vDirection; uniform vec3 sunDirection;
      void main(){
        vec3 d=normalize(vDirection); float h=max(d.y,0.);
        vec3 horizon=vec3(.77,.85,.86), zenith=vec3(.27,.56,.77);
        vec3 col=mix(horizon,zenith,pow(h,.55));
        col=mix(vec3(.69,.79,.81),col,smoothstep(-.35,.1,d.y));
        float s=max(dot(d,sunDirection),0.);
        col+=vec3(.9,.53,.18)*pow(s,35.)*.3;
        col+=vec3(1.,.86,.57)*pow(s,650.)*.5;
        col+=vec3(2.8,2.4,1.6)*smoothstep(.9993,.99975,s);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(390, 32, 20), skyMat); sky.frustumCulled = false; scene.add(sky);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), skyMat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(envScene, 0.05);
  scene.environment = environment.texture; scene.environmentIntensity = 0.5;
  pmrem.dispose(); envScene.children[0].geometry.dispose();

  function terrain(parent, width, depth, accent) {
    mesh(parent, cube, [mats.dirt, mats.dirt, mats.grass, mats.dirt, mats.dirt, mats.dirt], [0, -0.65, 0], [width, 1.3, depth]);
    const core = mesh(parent, new THREE.CylinderGeometry(1, 0.25, 1, 4, 2), mats.rock, [0, -4.3, 0], [width * 0.69, 6.4, depth * 0.69]);
    core.rotation.y = Math.PI / 4;
    for (let i = 0; i < 12; i++) {
      const side = i % 4, offset = (rand() - 0.5) * (side < 2 ? depth : width) * 0.85;
      rock(parent, side < 2 ? (side ? -1 : 1) * width * 0.43 : offset, -1.1 - rand() * 2.6, side < 2 ? offset : (side === 2 ? -1 : 1) * depth * 0.43, 1.2 + rand() * 1.7);
    }
    const tileCount = Math.floor((depth - 1) / 1.85) * 3;
    const tiles = new THREE.InstancedMesh(cube, mats.stone, tileCount);
    let index = 0;
    for (const x of [-7, 0, 7]) for (let i = 0; i < tileCount / 3; i++) {
      dummy.position.set(x + (rand() - 0.5) * 0.12, 0.025, -depth / 2 + 1.2 + i * 1.85);
      dummy.rotation.set(0, (rand() - 0.5) * 0.05, 0); dummy.scale.set(2.6 + rand() * 0.1, 0.045, 1.65 + rand() * 0.08); dummy.updateMatrix();
      tiles.setMatrixAt(index, dummy.matrix); tiles.setColorAt(index++, new THREE.Color().setScalar(0.82 + rand() * 0.18));
    }
    tiles.receiveShadow = true; parent.add(tiles);
    const grassGeo = new THREE.PlaneGeometry(0.13, 1, 1, 3); grassGeo.translate(0, 0.5, 0);
    const grass = new THREE.InstancedMesh(grassGeo, mats.grassBlade, 440);
    for (let i = 0; i < 440; i++) {
      const lane = i % 4, x = [-11, -3.5, 3.5, 11][lane] + (rand() - 0.5) * (lane === 0 || lane === 3 ? 1.8 : 2.7);
      dummy.position.set(THREE.MathUtils.clamp(x, -width / 2 + 0.3, width / 2 - 0.3), 0.01, (rand() - 0.5) * (depth - 0.7));
      dummy.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.3); dummy.scale.setScalar(0.25 + rand() * 0.55); dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix); grass.setColorAt(i, new THREE.Color().setHSL(0.2 + rand() * 0.06, 0.3, 0.36 + rand() * 0.2));
    }
    grass.receiveShadow = true; parent.add(grass);
    // Ivy over the cliff edges adds a softer silhouette to the floating terrain.
    const ivyMat = new THREE.MeshStandardMaterial({ color: 0x416d42, roughness: 1 });
    const ivy = new THREE.InstancedMesh(leafGeometry, ivyMat, 40);
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 10), f = (i % 10) / 10;
      dummy.position.set(side * (width / 2 - f * 2.1), -0.25 - f * (2.5 + row * 0.4), -depth * 0.3 + row * depth * 0.19);
      dummy.rotation.set(0, rand() * 6, 0); dummy.scale.set(0.3 + rand() * 0.25, 0.32, 0.38); dummy.updateMatrix(); ivy.setMatrixAt(i, dummy.matrix);
    }
    parent.add(ivy);
    return accent;
  }
  function tree(parent, x, z, color, size = 1) {
    const root = new THREE.Group(); root.position.set(x, 0, z); root.scale.setScalar(size); parent.add(root);
    beam(root, [0, 0, 0], [0.1, 3.9, 0], 0.33);
    beam(root, [0, 2, 0], [-1.1, 3.6, 0.3], 0.16);
    beam(root, [0.1, 2.6, 0], [1.2, 4, -0.4], 0.14);
    const crown = new THREE.Group(); crown.position.y = 3.1; root.add(crown);
    const tint = new THREE.Color(color).lerp(new THREE.Color(0x4b864c), 0.78);
    const leafMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.93, flatShading: false });
    const lightLeaf = leafMat.clone(); lightLeaf.color.offsetHSL(-0.01, 0.02, 0.05);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      mesh(crown, leafGeometry, i % 2 ? leafMat : lightLeaf, [Math.cos(a) * (i ? 1.05 : 0), i ? 0.6 + rand() * 0.8 : 1.9, Math.sin(a) * 0.9], [1.6, 1.5 + rand() * 0.5, 1.6]);
    }
    canopies.push({ object: crown, phase: rand() * 7 });
    for (let i = 0; i < 3; i++) rock(root, Math.cos(i * 2.1) * 0.65, 0.15, Math.sin(i * 2.1) * 0.6, 0.35);
  }
  function flower(parent, x, z, color) {
    const stem = new THREE.Group(); stem.position.set(x, 0, z); parent.add(stem);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4d813e, roughness: 1 });
    beam(stem, [0, 0, 0], [0.03, 0.65, 0], 0.025, stemMat);
    const petalMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
    const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), petalMat, 5);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2; dummy.position.set(Math.cos(a) * 0.16, 0.64, Math.sin(a) * 0.16); dummy.rotation.set(0, a, 0); dummy.scale.set(0.16, 0.065, 0.105); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
    }
    stem.add(petals); mesh(stem, leafGeometry, mats.gold, [0, 0.68, 0], [0.08, 0.07, 0.08], false);
    canopies.push({ object: stem, phase: rand() * 7, flower: true });
  }
  function lantern(parent, x, z) {
    block(parent, mats.wood, [x, 0.7, z], [0.18, 1.4, 0.18]);
    block(parent, mats.dark, [x, 1.55, z], [0.47, 0.12, 0.47]);
    mesh(parent, new THREE.CylinderGeometry(0.15, 0.15, 0.35, 6), mats.lamp, [x, 1.76, z]);
    mesh(parent, new THREE.ConeGeometry(0.36, 0.25, 4), mats.dark, [x, 2.03, z]);
  }
  function bridge(parent, z1, z2) {
    const center = (z1 + z2) / 2, depth = Math.abs(z2 - z1) + 0.4;
    block(parent, mats.wood, [0, -0.25, center], [5.4, 0.44, depth]);
    const count = Math.ceil(depth / 0.65);
    const planks = new THREE.InstancedMesh(cube, mats.wood, count);
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, -0.02, Math.min(z1, z2) + i * depth / count); dummy.rotation.set(0, (rand() - 0.5) * 0.01, 0); dummy.scale.set(5.35, 0.13, depth / count - 0.055); dummy.updateMatrix(); planks.setMatrixAt(i, dummy.matrix);
      planks.setColorAt(i, new THREE.Color().setScalar(0.78 + rand() * 0.22));
    }
    planks.castShadow = planks.receiveShadow = true; parent.add(planks);
    for (const x of [-2.65, 2.65]) {
      const points = Array.from({ length: 15 }, (_, i) => new THREE.Vector3(x, 1.5 - Math.sin(i / 14 * Math.PI) * 0.4, z1 + (z2 - z1) * i / 14));
      mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, 0.065, 5, false), mats.rope, [0, 0, 0]);
      for (const z of [z1, z2]) { block(parent, mats.wood, [x, 0.7, z], [0.24, 1.8, 0.24]); lantern(parent, x + Math.sign(x) * 0.48, z); }
      for (let i = 1; i < 5; i++) {
        const z = z1 + (z2 - z1) * i / 5;
        beam(parent, [x, 0.05, z], [x, 1.5 - Math.sin(i / 5 * Math.PI) * 0.4, z], 0.025, mats.rope);
      }
    }
  }
  const waterCanvas = document.createElement('canvas'); waterCanvas.width = waterCanvas.height = 128;
  const waterCtx = waterCanvas.getContext('2d'); const pixels = waterCtx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const i = (y * 128 + x) * 4; pixels.data[i] = 128 + Math.sin(x * Math.PI / 16 + Math.sin(y * Math.PI / 32)) * 25;
    pixels.data[i + 1] = 128 + Math.cos(y * Math.PI / 16 + Math.sin(x * Math.PI / 32)) * 25;
    pixels.data[i + 2] = 245; pixels.data[i + 3] = 255;
  }
  waterCtx.putImageData(pixels, 0, 0);
  const ripple = new THREE.CanvasTexture(waterCanvas); ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping; ripple.repeat.set(3, 3);
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x55b6ba, metalness: 0.15, roughness: 0.19, normalMap: ripple, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: 0.9, clearcoat: 1, clearcoatRoughness: 0.13 });
  const fallMat = new THREE.ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;vec3 p=position;p.z+=sin(uv.y*28.+uv.x*10.)*.04;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `varying vec2 vUv; uniform float uTime; void main(){
      float streak=sin(vUv.x*91.+sin(vUv.y*18.-uTime*3.)*1.4)*.5+.5;
      float flow=sin(vUv.y*65.+uTime*12.+vUv.x*14.)*.5+.5;
      float edge=smoothstep(0.,.09,vUv.x)*(1.-smoothstep(.91,1.,vUv.x));
      float end=smoothstep(0.,.23,vUv.y);
      vec3 col=mix(vec3(.25,.65,.7),vec3(.88,.98,1.),streak*.55+flow*.23);
      gl_FragColor=vec4(col,edge*end*(.48+streak*.36));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  function pond(parent, width, depth, withFall = true) {
    const x = width / 2 - 2.7, z = 3.8;
    const shore = mesh(parent, new THREE.CircleGeometry(2.2, 32), mats.dirt, [x, 0.035, z], [1, 1.35, 1], false); shore.rotation.x = -Math.PI / 2;
    const water = mesh(parent, new THREE.CircleGeometry(1.85, 48), waterMat, [x, 0.055, z], [1, 1.4, 1], false); water.rotation.x = -Math.PI / 2; ponds.push(water);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; rock(parent, x + Math.cos(a) * 2.05, 0.14, z + Math.sin(a) * 2.65, 0.25 + rand() * 0.2); }
    if (withFall) {
      const stream = mesh(parent, new THREE.PlaneGeometry(3, 1.5), waterMat, [width / 2 - 1.4, 0.06, z], [1, 1, 1], false); stream.rotation.x = -Math.PI / 2;
      const fall = mesh(parent, new THREE.PlaneGeometry(1.6, 20, 3, 20), fallMat, [width / 2 + 0.04, -9.9, z], [1, 1, 1], false); fall.rotation.y = Math.PI / 2;
      const other = fall.clone(); other.position.x += 0.15; other.position.z += 0.08; parent.add(other);
      waterfalls.push(new THREE.Vector3(parent.position.x + width / 2, 0, parent.position.z + z));
      const mistCanvas = document.createElement('canvas'); mistCanvas.width = mistCanvas.height = 64;
      const ctx = mistCanvas.getContext('2d'); const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffff7a'); g.addColorStop(1, '#ffffff00'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(mistCanvas), transparent: true, opacity: 0.65, depthWrite: false }));
      mist.position.set(width / 2, -15, z); mist.scale.set(8, 10, 1); parent.add(mist);
    }
  }
  function flag(parent, x, z, color = 0x9c76dc) {
    block(parent, mats.wood, [x, 2.7, z], [0.13, 5.4, 0.13]);
    const geo = new THREE.PlaneGeometry(1.8, 1.05, 12, 5); geo.translate(0.9, 0, 0);
    const flagMat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.92 });
    const object = mesh(parent, geo, flagMat, [x, 4.65, z]);
    flags.push(object);
    mesh(parent, new THREE.SphereGeometry(0.15, 8, 6), mats.gold, [x, 5.5, z]);
  }
  function sign(text, color = '#fff8e4') {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128; const ctx = canvas.getContext('2d');
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(0, 0, 512, 118, 26); ctx.fill();
    ctx.fillStyle = '#415e4f'; ctx.font = 'bold 38px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 61);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  }
  function guide(parent, x, z, message, shirt = 0xdfa251) {
    const root = new THREE.Group(); root.position.set(x, 0, z); parent.add(root);
    const skin = new THREE.MeshStandardMaterial({ color: 0xe6b58a, roughness: 0.8 });
    const cloth = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.95 });
    block(root, cloth, [0, 1.5, 0], [0.95, 0.95, 0.6]);
    block(root, skin, [0, 2.34, 0], [0.8, 0.8, 0.75]);
    const hat = new THREE.MeshStandardMaterial({ color: 0x8e774b, roughness: 0.9 });
    block(root, hat, [0, 2.79, 0], [1.2, 0.12, 1]); block(root, hat, [0, 2.96, 0], [0.76, 0.3, 0.7]);
    for (const side of [-1, 1]) {
      block(root, mats.dark, [side * 0.25, 0.54, 0], [0.4, 1.03, 0.5]);
      block(root, skin, [side * 0.16, 2.4, 0.385], [0.07, 0.09, 0.02]);
      block(root, mats.dark, [side * 0.16, 2.4, 0.4], [0.055, 0.075, 0.02]);
    }
    block(root, mats.wood, [0, 1.55, -0.48], [0.7, 0.8, 0.4]);
    const arm = new THREE.Group(); arm.position.set(-0.65, 1.85, 0); root.add(arm);
    block(arm, cloth, [0, -0.2, 0], [0.32, 0.45, 0.45]); block(arm, skin, [0, -0.55, 0], [0.3, 0.35, 0.4]);
    block(root, cloth, [0.65, 1.5, 0], [0.3, 0.9, 0.45]);
    const bubble = sign(message); bubble.position.set(0, 3.95, 0); bubble.scale.set(4.3, 1.08, 1); root.add(bubble);
    guides.push({ root, arm, bubble, phase: rand() * 6, world: new THREE.Vector3() });
  }

  // Soft cloud sprites use overlapping gradients instead of opaque block meshes.
  const cloudCanvas = document.createElement('canvas'); cloudCanvas.width = 512; cloudCanvas.height = 256;
  const ctx = cloudCanvas.getContext('2d');
  for (let i = 0; i < 40; i++) {
    const x = 100 + rand() * 312, y = 98 + rand() * 72, r = 32 + rand() * 49;
    const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r); g.addColorStop(0, '#ffffffa6'); g.addColorStop(0.6, '#fffdf75a'); g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const cloudTexture = new THREE.CanvasTexture(cloudCanvas); cloudTexture.colorSpace = THREE.SRGBColorSpace;
  for (let i = 0; i < 40; i++) {
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture, transparent: true, opacity: 0.65 + rand() * 0.3, depthWrite: false, fog: true }));
    const side = i % 2 ? 1 : -1;
    cloud.position.set(side * (22 + rand() * 90), -14 - rand() * 16 + (i % 6 === 0 ? 48 : 0), 60 - rand() * 420);
    const size = 19 + rand() * 26; cloud.scale.set(size * 2, size, 1); cloud.userData.baseX = cloud.position.x; scene.add(cloud); clouds.push(cloud);
  }
  const distantMat = new THREE.MeshStandardMaterial({ color: 0x7b9a94, roughness: 1, flatShading: true });
  for (let i = 0; i < 13; i++) {
    const side = i % 2 ? 1 : -1;
    const group = new THREE.Group(); group.position.set(side * (80 + rand() * 80), -38 - rand() * 15, 30 - i * 28);
    mesh(group, new THREE.ConeGeometry(1, 1, 6), distantMat, [0, 0, 0], [22 + rand() * 20, 27 + rand() * 30, 20 + rand() * 20]);
    scene.add(group);
  }
  const birdMat = new THREE.MeshStandardMaterial({ color: 0x46575c, roughness: 0.82, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.15, 1, 0.03, -0.17, 0.4, 0, -0.35], 3)); wingGeo.computeVertexNormals();
  for (let i = 0; i < 11; i++) {
    const root = new THREE.Group(); scene.add(root);
    mesh(root, new THREE.SphereGeometry(1, 6, 4), birdMat, [0, 0, 0], [0.14, 0.13, 0.5], false);
    const left = mesh(root, wingGeo, birdMat, [0, 0, 0], [-1, 1, 1], false);
    const right = mesh(root, wingGeo, birdMat, [0, 0, 0], [1, 1, 1], false);
    birds.push({ root, left, right, phase: rand() * 6.28, z: 15 - i * 24, side: i % 2 ? -1 : 1, height: 9 + rand() * 8 });
  }
  const butterflyGeo = new THREE.CircleGeometry(0.22, 12); butterflyGeo.scale(1, 1.4, 1); butterflyGeo.translate(0.2, 0, 0);
  for (let i = 0; i < 12; i++) {
    const root = new THREE.Group(); scene.add(root);
    const mat = new THREE.MeshStandardMaterial({ color: [0xf5c74d, 0x70cce1, 0xee98a7][i % 3], side: THREE.DoubleSide, roughness: 0.65 });
    const left = mesh(root, butterflyGeo, mat, [0, 0, 0], [-1, 1, 1], false), right = mesh(root, butterflyGeo, mat, [0, 0, 0], [1, 1, 1], false);
    root.rotation.x = -Math.PI / 2;
    butterflies.push({ root, left, right, phase: rand() * 6, x: i % 2 ? -8.8 : 9, z: 19 - Math.floor(i / 2) * 32 });
  }
  for (let i = 0; i < 2; i++) {
    const balloon = new THREE.Group(); balloon.position.set(i ? -48 : 45, i ? 22 : 17, i ? -121 : -44); scene.add(balloon);
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 64; const ctx = canvas.getContext('2d');
    for (let j = 0; j < 12; j++) { ctx.fillStyle = j % 2 ? '#fff3d5' : i ? '#c28d67' : '#d8a655'; ctx.fillRect(j * 256 / 12, 0, 256 / 12 + 1, 64); }
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.88 });
    mesh(balloon, new THREE.SphereGeometry(2.8, 24, 16), mat, [0, 0, 0], [1, 1.3, 1]);
    block(balloon, mats.wood, [0, -5, 0], [1.3, 1, 1.1]);
    for (const x of [-0.55, 0.55]) for (const z of [-0.4, 0.4]) beam(balloon, [x, -4.7, z], [x * 2, -2.7, z * 2], 0.025, mats.rope);
    balloons.push({ object: balloon, base: balloon.position.y, phase: rand() * 6 });
  }
  function update(dt, elapsed, camera, playerPos) {
    time.value = elapsed; sky.position.copy(camera.position); ripple.offset.set(elapsed * 0.012 % 1, elapsed * 0.018 % 1);
    for (const c of canopies) { c.object.rotation.z = Math.sin(elapsed * (c.flower ? 2 : 1.3) + c.phase) * (c.flower ? 0.09 : 0.023); c.object.rotation.x = Math.cos(elapsed * 0.9 + c.phase) * 0.012; }
    for (const object of flags) {
      const p = object.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 3.8 - elapsed * 4.5 + y * 2) * 0.14 * x); }
      p.needsUpdate = true; object.geometry.computeVertexNormals();
    }
    for (const c of clouds) c.position.x = c.userData.baseX + Math.sin(elapsed * 0.035 + c.position.z) * 7;
    for (const bird of birds) {
      const a = elapsed * 0.17 + bird.phase;
      bird.root.position.set(bird.side * 23 + Math.cos(a) * 13, bird.height + Math.sin(a * 2) * 1.8, bird.z + Math.sin(a) * 15);
      bird.root.rotation.set(0, -a, Math.sin(a) * 0.12);
      bird.left.rotation.z = Math.sin(elapsed * 5.4 + bird.phase) * 0.4; bird.right.rotation.z = -bird.left.rotation.z;
    }
    for (const b of butterflies) {
      const a = elapsed * 0.8 + b.phase;
      b.root.position.set(b.x + Math.sin(a) * 1.5, 1 + Math.sin(a * 2.3) * 0.4, b.z + Math.cos(a * 0.8) * 1.5);
      b.root.rotation.z = -a; b.left.rotation.y = Math.sin(elapsed * 19 + b.phase) * 0.9; b.right.rotation.y = -b.left.rotation.y;
    }
    for (const g of guides) {
      g.root.getWorldPosition(g.world); const distance = g.world.distanceTo(playerPos);
      camera.getWorldDirection(cameraDirection); guideDirection.subVectors(g.world, camera.position).normalize();
      g.arm.rotation.z = distance < 19 ? -2.35 + Math.sin(elapsed * 5 + g.phase) * 0.25 : -0.08;
      if (distance < 23) { const target = Math.atan2(playerPos.x - g.world.x, playerPos.z - g.world.z); g.root.rotation.y += Math.atan2(Math.sin(target - g.root.rotation.y), Math.cos(target - g.root.rotation.y)) * Math.min(1, dt * 3); }
      g.bubble.visible = window.innerWidth > 800 && distance < 21 && cameraDirection.dot(guideDirection) > 0.18; g.bubble.position.y = 4 + Math.sin(elapsed * 2 + g.phase) * 0.07;
      g.bubble.material.opacity = THREE.MathUtils.clamp((21 - distance) / 6, 0, 1);
    }
    for (const b of balloons) { b.object.position.y = b.base + Math.sin(elapsed * 0.27 + b.phase) * 1.4; b.object.rotation.z = Math.sin(elapsed * 0.2 + b.phase) * 0.04; }
  }
  return { terrain, tree, flower, bridge, pond, flag, guide, update, mats, waterfalls,
    stats: () => ({ birds: birds.length, butterflies: butterflies.length, guides: guides.length, waterfalls: waterfalls.length, treesAndFlowers: canopies.length, ponds: ponds.length, flags: flags.length, animationTime: time.value }) };
}
