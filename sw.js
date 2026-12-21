// JT Atlas · public offline reader
(function service(manifest) {
  const root = new URL(self.registration.scope)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(root.hostname)
  if (
    root.origin !== self.location.origin ||
    !(root.pathname === '/jt-atlas/' || (local && root.pathname === '/'))
  )
    return

  const prefix = 'jt-atlas:public:v1:' + root.pathname + ':'
  const catalog = prefix + 'catalog'
  const url = (path) => new URL(path, root).href
  const marker = url('__offline_public__')
  const core = ['政治', '經濟', '社會']
  const parts = [...core, ...manifest.files.map((f) => f.section).filter(Boolean)]
  const pack = (version) => prefix + 'files:' + version
  const bucket = (s) => s.bucket || pack(s.version)
  const get = async () => (await caches.match(marker, { cacheName: catalog }))?.json()
  async function put(record) {
    const cache = await caches.open(catalog)
    await cache.put(
      marker,
      new Response(JSON.stringify(record), { headers: { 'Content-Type': 'application/json' } }),
    )
  }
  async function inspect() {
    const saved = await get()
    if (!saved) return
    const cache = await caches.open(bucket(saved))
    const names = new Set((await cache.keys()).map((request) => request.url))
    return { ...saved, complete: saved.files.every((path) => names.has(url(path))) }
  }

  // The active version changes only after all public files have passed integrity checks.
  async function install(sections, previous) {
    const files = manifest.files.filter((f) => !f.section || sections.includes(f.section))
    const id = pack(manifest.version) + '-' + (previous?.bucket?.endsWith('-1') ? '2' : '1')
    const destination = await caches.open(id)
    const old = previous ? bucket(previous) : ''
    try {
      for (const file of files) {
        const path = url(file.name)
        if (old) {
          const cached = await caches.match(path, { cacheName: old })
          if (cached && previous.hashes?.[file.name] === file.hash) {
            if (old !== id) await destination.put(path, cached)
            continue
          }
        }
        const response = await fetch(path, {
          mode: 'same-origin',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
        })
        if (!response.ok || response.status !== 200 || response.redirected) throw Error('download')
        const digest = new Uint8Array(
          await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer()),
        )
        const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
        if (hash !== file.hash) throw Error('integrity')
        await destination.put(path, response)
      }
      await put({
        sections,
        bucket: id,
        version: manifest.version,
        size: files.reduce((s, f) => s + f.bytes, 0),
        files: files.map((file) => file.name),
        hashes: Object.fromEntries(files.map((file) => [file.name, file.hash])),
      })
    } catch (err) {
      if (id !== old) await caches.delete(id)
      throw err
    }
    if (old && old !== id) await caches.delete(old)
  }

  let requests = Promise.resolve()
  async function handle({ command, section }) {
    const state = await inspect()
    if (command === 'remove' || command === 'save') {
      const target =
        section === '全部'
          ? parts
          : section === 'w'
            ? core
            : parts.filter((p) => p === section || (/^[a-f]$/.test(section) && p.startsWith(section + '-')))
      if (!target.length) throw Error('invalid')
      const selected = new Set(state?.sections || [])
      for (const p of target) command === 'save' ? selected.add(p) : selected.delete(p)
      const sections = parts.filter((p) => selected.has(p))
      if (!sections.length) {
        // Keep sibling GitHub Pages projects and private storage untouched.
        for (const name of await caches.keys()) {
          if (name.startsWith(prefix + 'files:')) await caches.delete(name)
        }
        await caches.delete(catalog)
      } else if (
        state?.complete &&
        state.version === manifest.version &&
        state.sections.join() === sections.join()
      ) {
        return handle({ command: 'status' })
      } else {
        await install(sections, state)
      }
    } else if (command === 'update' && state && (!state.complete || state.version !== manifest.version)) {
      await install(state.sections, state)
    }
    const after = command === 'status' ? state : await inspect()
    return {
      version: manifest.version,
      size: manifest.size,
      baseSize: manifest.files.filter((f) => !f.section).reduce((s, f) => s + f.bytes, 0),
      sections: after?.sections || [],
      savedVersion: after?.version || '',
      savedSize: after?.size || 0,
      complete: !!after?.complete,
    }
  }

  self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
  self.addEventListener('message', (event) => {
    const port = event.ports[0]
    if (!port || !event.source?.url?.startsWith(root.href) || event.data?.type !== 'jt-atlas-public') return
    const run = async () => {
      try {
        port.postMessage(await handle(event.data))
      } catch (err) {
        port.postMessage({
          error:
            err?.name === 'QuotaExceededError'
              ? 'quota'
              : err?.message === 'integrity'
                ? 'integrity'
                : 'download',
        })
      }
    }
    requests = requests.then(run, run)
    event.waitUntil(requests)
  })
  self.addEventListener('fetch', (event) => {
    const req = event.request
    if (
      req.method !== 'GET' ||
      !req.url.startsWith(root.href) ||
      req.headers.has('authorization') ||
      req.headers.has('range') ||
      req.url.includes('?')
    )
      return
    const parsed = new URL(req.url)
    if (parsed.hash) {
      const keys = parsed.hash.slice(1).split('&')
      const allowed =
        /^(?:(?:place|event|read|cross|supply|good|books|layers|metric|graph)=[a-zA-Z\d_%.,-]{0,400}|(?:from|to)=-?\d{1,8}|(?:figure|unknown)=\d{1,4}|timeline(?:=annual)?|topics|notes(?:=lex)?|review|library|page=\d{1,3}|pages|figures=all|charts(?:=\d{1,3})?)$/
      if (!keys.every((x) => allowed.test(x))) return
    }
    const path = parsed.pathname.slice(root.pathname.length) || 'index.html'
    // Only same-origin public shell assets are eligible. OAuth callbacks bypass this handler.
    if (
      !manifest.files.some((file) => file.name === path) &&
      !/^chapters\/[a-f]-\d{3}-[a-f0-9]{12}\.json$/.test(path) &&
      !/^assets\/[A-Za-z0-9_.-]+\.(js|css|woff2?|png|svg|webp)$/.test(path)
    )
      return
    event.respondWith(
      (async () => {
        try {
          const saved = await get()
          if (saved?.files.includes(path)) {
            const response = await caches.match(url(path), { cacheName: bucket(saved) })
            if (response) return response
          }
        } catch {
          /* Network remains usable if local storage has been revoked. */
        }
        return fetch(req)
      })(),
    )
  })
})({"version":"6b742cd2c720fdc0","size":2636567,"files":[{"name":"index.html","hash":"0a7e087c1672d1b5130aa0ddad9bb20d36c1accebdf620b45332ef5a3e503e81","bytes":2441,"section":""},{"name":"manifest.webmanifest","hash":"d9e0b1e714adb3deac5fb9e8cca762efc89296ec82967280d5a39cd9ec4782ff","bytes":325,"section":""},{"name":"privacy.html","hash":"1ed3ac3444525217a75105d4d35eb58fbbc7093c2469fc7aebbd98ab39b7c848","bytes":4743,"section":""},{"name":"icon.svg","hash":"21859196251479eb61e0897c78fbcf394ef07565117646951ee14b9f5960f7dc","bytes":428,"section":""},{"name":"icon-192.png","hash":"80112f725882809b1fd22be4d95c4cdfe6e48b8d192ca4d4e509f8168046571a","bytes":7093,"section":""},{"name":"icon-512.png","hash":"d8911d9304d5f12c151de14543d728fe2c6b1ae82369d6a046f1653d1e0dcd4d","bytes":21130,"section":""},{"name":"world.json","hash":"04342cdc1e3016bcd7db1630de95684d67b79fe3c8c460321e87aef469502394","bytes":756420,"section":""},{"name":"world-atlas-license.txt","hash":"8048290dfdb6e83fbed17e8985c8cfc4ce9da9b842642f3d3e497280790cfa31","bytes":734,"section":""},{"name":"assets/book-index-Czb0lQ04.js","hash":"218c5357dc5b89dd7ed5c8335a68a59bd79833ab2f9fc0d20ca302890eb70854","bytes":190491,"section":""},{"name":"assets/edition-2020-C4qE91Sc.js","hash":"228d0fa93f8d9962e05461708df2e8810f113fb13592a634c66cfcf9c7266c7b","bytes":484965,"section":""},{"name":"assets/index-CzXmcFyH.css","hash":"42624f440b192da68f233ed287cc75cf88d242de24b5d3a741279cb845e60cdf","bytes":70018,"section":""},{"name":"assets/index-Dy0stogS.js","hash":"fe4c1a59540e33a22ce17b27a1a2c151db554566addc00c6dd7d147956b79434","bytes":911378,"section":""},{"name":"chapters/a-001-07cc874378fb.json","hash":"07cc874378fb06c2620833070d074ad9c5260d8bbc14ebf0ec9582880cb061b2","bytes":461,"section":"a-001"},{"name":"chapters/a-002-80b7074615e0.json","hash":"80b7074615e03f3f7960ada4d5e04df9520dcbbaa5f6363daf733750166a029b","bytes":6779,"section":"a-002"},{"name":"chapters/a-003-24ac0f1e2d3a.json","hash":"24ac0f1e2d3a0418f6c221ad14a32d21dab93e2ea22a7d97797597936a0f0bd6","bytes":9506,"section":"a-003"},{"name":"chapters/a-004-485756399ef4.json","hash":"485756399ef41eb193753e701920d60a0a3aaf53bf2bd571ed705a0fbb2e3843","bytes":3927,"section":"a-004"},{"name":"chapters/a-005-d738c34e3b60.json","hash":"d738c34e3b603a743516fcfc29fd76300f1c36edcf58269a2fd9ba8464530cab","bytes":3199,"section":"a-005"},{"name":"chapters/a-006-563a03e4012e.json","hash":"563a03e4012e389f89919a45d4e18fe83571133b4702d6be04ae232c45491f8d","bytes":3588,"section":"a-006"},{"name":"chapters/a-007-1228ce002dca.json","hash":"1228ce002dca6e1fdcc8fb04e73fc05bd561f33b61b4a74c45f0610ef95b7480","bytes":3216,"section":"a-007"},{"name":"chapters/a-008-235737383b8b.json","hash":"235737383b8b8e27365ee29346ea568851654dd87455f9769e4bed580be0617b","bytes":1429,"section":"a-008"},{"name":"chapters/a-009-183311f4c943.json","hash":"183311f4c9438f607f6ae5e60b3c827b731513d3906f0ddf24de625f088f1b39","bytes":3847,"section":"a-009"},{"name":"chapters/a-010-477011e3f0ed.json","hash":"477011e3f0ed3a4e5efaa060b6959cc0d3d81012dd8e95c84838db7ae6691d12","bytes":5546,"section":"a-010"},{"name":"chapters/a-011-adcc51d7cf71.json","hash":"adcc51d7cf712bddee27592f988a047c2c83033cc7e2e733d4bca8cefa9b78b1","bytes":4102,"section":"a-011"},{"name":"chapters/a-012-a3c70f258a1d.json","hash":"a3c70f258a1d3af3491790d95b4bc8738863ff26e1652e39737004fc46e8bc44","bytes":3847,"section":"a-012"},{"name":"chapters/b-001-2c70d10326e9.json","hash":"2c70d10326e935275bb294ffb210937149e3543b6fd9224c5aa660315ba89bb0","bytes":259,"section":"b-001"},{"name":"chapters/b-002-0b5a9b58f510.json","hash":"0b5a9b58f5102a837ea761b553d26cf75becef1bbedb8f5c786732258db74316","bytes":1768,"section":"b-002"},{"name":"chapters/b-003-ce7dd522e95e.json","hash":"ce7dd522e95e91ebc14ef0b59055de8aded4c67be5294846f402eb1eeb0cbcbe","bytes":8666,"section":"b-003"},{"name":"chapters/b-004-2a8c18427c3f.json","hash":"2a8c18427c3f05d455593a6842c9554fe621c3dc768371334f9291b88dc91219","bytes":7043,"section":"b-004"},{"name":"chapters/b-005-cd7b270e86ae.json","hash":"cd7b270e86ae6cebcf7fc130ede7d564a870abb28d287088b46e259944291633","bytes":9782,"section":"b-005"},{"name":"chapters/b-006-75ed0a970a48.json","hash":"75ed0a970a48d515ae2637f02d6c3c8e51320210a0ae93e56866699d3db67ac8","bytes":7497,"section":"b-006"},{"name":"chapters/b-007-7f3de5d3520a.json","hash":"7f3de5d3520a9adb66fda244d91285c7c149b18c3ab13f28685651d9a2d5ba72","bytes":14639,"section":"b-007"},{"name":"chapters/b-008-fe303c670639.json","hash":"fe303c67063986279d3d4d9d889d9e5ed1e18246fab705f5401d9c33870a7e4a","bytes":10975,"section":"b-008"},{"name":"chapters/b-009-880551e1a8fe.json","hash":"880551e1a8fe8cdd20d07514bd7b0dfd11fe847098a927ea45faaaaf811d1b14","bytes":611,"section":"b-009"},{"name":"chapters/b-010-204a3554cec6.json","hash":"204a3554cec61490f264780b813cb0e0b5397c3f23d55a4410cd39927be30646","bytes":10540,"section":"b-010"},{"name":"chapters/c-001-94caed0a1cc3.json","hash":"94caed0a1cc3134fb6eca8ab50ee740895ab613460b9ede785a52871fc711421","bytes":548,"section":"c-001"},{"name":"chapters/c-002-8c5de7a2d69b.json","hash":"8c5de7a2d69b92697e3ccce897f45e6e3bc7966efb2ce594a5c3bbde85424098","bytes":3724,"section":"c-002"},{"name":"chapters/c-003-64126f0c68ee.json","hash":"64126f0c68eec5e4aab1fa9a262dbe1c3b107962eee3ebacbce6dc40c3bd6544","bytes":26344,"section":"c-003"},{"name":"chapters/c-004-69bf37d5af90.json","hash":"69bf37d5af905592c36913c9d73478ec2911be2e13467d8f17e8728014ff9467","bytes":8528,"section":"c-004"},{"name":"chapters/c-005-30f4ce2f0b48.json","hash":"30f4ce2f0b48ad92e5e0371a7878b42a9e1c7b532fc38019922b14585d5b28d3","bytes":22731,"section":"c-005"},{"name":"chapters/c-006-beed2b7221fb.json","hash":"beed2b7221fb925f5b7d27abf0f164d32837d6b39946eee8d17f8009115314a2","bytes":3299,"section":"c-006"}]})
