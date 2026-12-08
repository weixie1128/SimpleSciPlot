/* SimpleSciPlot 启动自检：核对“属性面板控件键”是否被当前渲染/分析代码真正读取。
   只在本地开发环境（localhost / file:// / ?selfcheck=1 / localStorage.sspSelfCheck=1）自动运行；
   线上用户不受影响，也可以在控制台手动执行 runSspSelfCheck()。 */
(function () {
  'use strict';
  if (window.__sspSelfCheckInstalled) return;
  window.__sspSelfCheckInstalled = true;

  var TYPES = ['hist', 'kde', 'box', 'violin', 'scatter', 'stacked', 'pie', 'heatmap', 'radar', 'volcano'];
  // 仅在导出/画布层面生效的键；pointSize/opacity/pieBorder* 是“一键同步到各系列”的联动控件。
  var EXEMPT = { dpi: 1, format: 1, exportScale: 1, pointSize: 1, opacity: 1, pieBorderWidth: 1, pieBorderColor: 1 };
  // 需要额外打开才进入渲染分支的数值门槛。
  var PROBE = { volcano: { volcanoTopN: 10 } };

  function clone(value) {
    try { return structuredClone(value); } catch (e) { return JSON.parse(JSON.stringify(value)); }
  }

  function panelKeys(type) {
    var keys = new Set(), layers = [];
    try { layers = (typeof galleryStudioLayers === 'function' ? galleryStudioLayers() : []) || []; } catch (e) {}
    layers.forEach(function (layer) {
      var id = Array.isArray(layer) ? layer[0] : (layer && (layer.id || layer.key));
      if (!id) return;
      var html = '';
      try { html = gallerySpecificPropertyHtml(type, id) || ''; } catch (e) { return; }
      var re = /data-gsetting="([^"]+)"/g, m;
      while ((m = re.exec(html))) keys.add(m[1]);
    });
    return keys;
  }

  function checkType(type) {
    var saved = state.gallery, sandbox = null;
    try {
      sandbox = clone(saved);
      sandbox.type = type;
      if (!sandbox.settings || typeof sandbox.settings !== 'object') sandbox.settings = {};
      state.gallery = sandbox;
      var def = galleryDef();
      sandbox.rows = normalizeGalleryRows(galleryTemplateRows(type), def.schema);
      var keys = panelKeys(type);
      // 打开所有布尔开关，让“仅勾选后才读取”的样式项也进入渲染路径。
      Object.keys(sandbox.settings).forEach(function (k) {
        if (typeof sandbox.settings[k] === 'boolean') sandbox.settings[k] = true;
      });
      if (type === 'heatmap') sandbox.settings.heatmapPalette = 'custom';
      if (PROBE[type]) Object.keys(PROBE[type]).forEach(function (k) { sandbox.settings[k] = PROBE[type][k]; });
      var read = new Set();
      sandbox.settings = new Proxy(sandbox.settings, {
        get: function (target, prop, receiver) {
          if (typeof prop === 'string') read.add(prop);
          return Reflect.get(target, prop, receiver);
        },
        has: function (target, prop) {
          if (typeof prop === 'string') read.add(prop);
          return Reflect.has(target, prop);
        },
        set: function (target, prop, value, receiver) {
          return Reflect.set(target, prop, value, receiver);
        }
      });
      analyzeGalleryData();
      gallerySvgMarkup('sspSelfCheckSvg', false);
      var missing = [];
      keys.forEach(function (key) {
        if (!read.has(key) && !EXEMPT[key]) missing.push(key);
      });
      return { type: type, missing: missing, panelCount: keys.size, readCount: read.size };
    } catch (e) {
      return { type: type, error: e.message, missing: [] };
    } finally {
      state.gallery = saved;
    }
  }

  function run() {
    var results = TYPES.map(checkType).filter(function (r) { return r.error || r.missing.length; });
    if (!results.length) {
      console.log('%c[SimpleSciPlot 自检] 通过：所有图中的面板控件都能被当前渲染/分析代码读取。', 'color:#2e7d32;font-weight:600');
      return [];
    }
    console.group('%c[SimpleSciPlot 自检] 发现可能失效的控件', 'color:#c62828;font-weight:600');
    results.forEach(function (r) {
      if (r.error) console.warn(r.type, '自检执行异常：', r.error);
      else console.warn(r.type, '面板有、渲染代码没读取：', r.missing.join(', '));
    });
    console.groupEnd();
    return results;
  }

  window.runSspSelfCheck = run;
  window.addEventListener('load', function () {
    var dev = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname) ||
      location.protocol === 'file:' ||
      /[?&]selfcheck=1/.test(location.search) ||
      (function () { try { return localStorage.getItem('sspSelfCheck') === '1'; } catch (e) { return false; } })();
    if (dev) setTimeout(run, 1800);
  });
})();
