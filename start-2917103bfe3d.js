// The release data is immutable, keyed by the digest of each gzip stream.
(async function launch(manifest) {
  const el = id => document.getElementById(id);
  const status = el('statusText');
  const total = manifest.files.reduce((n, f) => n + f.size, 0);
  const received = new Map();
  let cache;
  function progress(file, n) {
    received.set(file.name, n);
    const sum = [...received.values()].reduce((a, b) => a + b, 0);
    const percent = Math.min(99, Math.floor(100 * sum / total));
    el('road').value = percent;
    el('percent').textContent = percent + '%';
    status.textContent = percent < 99 ? '正在载入逐日天气' : '正在翻开手账';
  }
  async function unpack(file) {
    let bytes;
    for (let attempt = 0; attempt < 3; attempt++) {
      const abort = new AbortController();
      let timeout;
      const arm = () => {
        clearTimeout(timeout);
        timeout = setTimeout(() => abort.abort(), 28000);
      };
      try {
        arm();
        const hit = !attempt && await cache?.match(file.name);
        const response = hit || await fetch(file.name, {
          signal: abort.signal, cache: attempt ? 'reload' : 'default'
        });
        if (!response.ok) throw Error(String(response.status));
        const reader = response.body.getReader();
        let count = 0;
        const buffer = new Uint8Array(file.size);
        while (true) {
          const {value, done} = await reader.read();
          if (done) break;
          arm();
          buffer.set(value, count);
          count += value.length;
          progress(file, count);
        }
        if (count !== file.size) throw Error('Incomplete data');
        if (crypto.subtle) {
          const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
          if (Array.from(digest, n => n.toString(16).padStart(2, '0')).join('') !== file.sha) {
            throw Error('Invalid weather data');
          }
        }
        const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes = new Uint8Array(await new Response(stream).arrayBuffer());
        if (bytes.length !== file.unpacked) throw Error('Invalid size');
        if (!hit && cache) cache.put(file.name, new Response(buffer)).catch(() => {});
        return bytes;
      } catch (e) {
        if (attempt === 2) throw e;
        await new Promise(resolve => setTimeout(resolve, 550 * (attempt + 1)));
      } finally {
        clearTimeout(timeout);
      }
    }
  }
  try {
    if (!window.DecompressionStream) throw Error('Browser version');
    try { cache = await caches.open('sojourn-weather-v1'); } catch {}
    const bytes = new Uint8Array(manifest.cells * manifest.days * 6);
    let data;
    await Promise.all(manifest.files.map(async file => {
      const src = await unpack(file);
      if (file.start === undefined) {
        data = JSON.parse(new TextDecoder().decode(src));
        return;
      }
      // The archive groups like bytes across neighbouring grid points, without rounding.
      let p = 0;
      for (let channel = 0; channel < 6; ++channel) {
        for (let day = file.start; day < file.start + file.days; ++day) {
          let dest = day * 6 + channel;
          for (let grid = 0; grid < manifest.cells; ++grid, dest += manifest.days * 6) {
            bytes[dest] = src[p++];
          }
        }
      }
    }));
    if (crypto.subtle) {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      if (Array.from(digest, n=>n.toString(16).padStart(2,'0')).join('') !== manifest.checksum)
        throw Error('Invalid calendar');
    }
    data.WORLD.wx = new DataView(bytes.buffer);
    window.sojournData = data;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.onload = () => document.querySelector('.coverMenu') ? resolve() : reject(Error('Startup'));
      s.onerror = reject;
      s.src = manifest.app;
      document.head.append(s);
    });
    delete window.sojournData;
  } catch (err) {
    console.error('游戏载入未完成', err);
    status.textContent = window.DecompressionStream ? '没能载入完整资料，请检查网络后重试。' : '请使用新版 Safari、Chrome、Edge 或 Firefox 打开。';
    el('retry').hidden = false;
    el('retry').onclick = event => { event.preventDefault(); location.reload(); };
    el('percent').hidden = el('road').hidden = true;
  }
})({"files":[{"name":"climate/2021-64af25eb0940.bin","sha":"64af25eb0940b74614b6ba8a13a5a7b3f579d39bf729eb83ab389d5d8c46d82d","size":1650222,"unpacked":3793080,"start":0,"days":365},{"name":"climate/2022-c656930ede9c.bin","sha":"c656930ede9c7341cfca993aa1119caeda6820eaec5a62d4948bbcc4dfd46a57","size":1632291,"unpacked":3793080,"start":365,"days":365},{"name":"climate/2023-d8a5fb709e9c.bin","sha":"d8a5fb709e9c277cc1dbf1bb2d5e7dc652c9ed6490e84a052b2b56197f85ac81","size":1629024,"unpacked":3793080,"start":730,"days":365},{"name":"climate/2025-46425229ada4.bin","sha":"46425229ada4c7e7bac25c5cb767659c74232c46fc9c7b53be17e892ebfcd206","size":1642789,"unpacked":3793080,"start":1095,"days":365},{"name":"climate/2024-274b54ace08b.bin","sha":"274b54ace08b9771a0a60af09a17e394e1c295c76d14b5b7a0aa7ccf3719ca0d","size":1658818,"unpacked":3803472,"start":1460,"days":366},{"name":"climate/places-7d887880c442.bin","sha":"7d887880c44256c439d3d0b24c9a554db6bbe932a1a9fbb65d2a20717b2acbb5","size":2529065,"unpacked":5255082}],"checksum":"63f17d53bcd186385426c6dd0aaa24a76617f4de296672a39688e045aae8cc06","cells":1732,"days":1826,"app":"game-a94e958e7c9d.js"});
