/**
 * ClearPulse — Lightweight ML Monitoring Tracker
 *
 * Usage: Add this ONE line to your app:
 *
 *   <script src="http://localhost:8000/tracker.js"
 *     data-token="YOUR_API_TOKEN"
 *     data-model="MODEL_ID">
 *   </script>
 *
 * That's it. It auto-captures:
 *   - API calls to your ML endpoints
 *   - Prediction inputs/outputs
 *   - Latency
 *   - Errors
 *
 * Or use the global ClearPulse object manually:
 *
 *   ClearPulse.log({ inputs: {...}, outputs: {...} })
 *   ClearPulse.logActual({ request_id: "...", actual: {...} })
 */

(function () {
  "use strict";

  // ── Read config from script tag ─────────────────────
  var scriptTag = document.currentScript || (function () {
    var scripts = document.getElementsByTagName("script");
    for (var i = scripts.length - 1; i >= 0; i--) {
      if (scripts[i].src && scripts[i].src.indexOf("clearpulse") !== -1) return scripts[i];
    }
    return null;
  })();

  var CONFIG = {
    serverUrl: scriptTag ? scriptTag.src.replace(/\/tracker\.js.*$/, "").replace(/\/static\/clearpulse\.js.*$/, "") : "http://localhost:8000",
    token: scriptTag ? scriptTag.getAttribute("data-token") : null,
    modelId: scriptTag ? parseInt(scriptTag.getAttribute("data-model")) : null,
    autoCapture: scriptTag ? scriptTag.getAttribute("data-auto-capture") !== "false" : true,
    captureEndpoints: scriptTag ? (scriptTag.getAttribute("data-endpoints") || "").split(",").filter(Boolean) : [],
    debug: scriptTag ? scriptTag.getAttribute("data-debug") === "true" : false,
    batchSize: 20,
    flushInterval: 5000,
  };

  // ── Internal state ──────────────────────────────────
  var queue = [];
  var flushTimer = null;

  function debugLog() {
    if (CONFIG.debug) console.log("[ClearPulse]", ...arguments);
  }

  // ── API Helper ──────────────────────────────────────
  function sendToServer(endpoint, data, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open("POST", CONFIG.serverUrl + "/api/v1" + endpoint, true);
    xhr.setRequestHeader("Content-Type", "application/json");
    if (CONFIG.token) {
      xhr.setRequestHeader("Authorization", "Bearer " + CONFIG.token);
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          debugLog("Sent to", endpoint, "status:", xhr.status);
          if (callback) callback(null, JSON.parse(xhr.responseText || "{}"));
        } else {
          debugLog("Error sending to", endpoint, "status:", xhr.status);
          if (callback) callback(new Error("HTTP " + xhr.status));
        }
      }
    };
    xhr.send(JSON.stringify(data));
  }

  // ── Queue & Batch Flush ─────────────────────────────
  function enqueue(prediction) {
    queue.push(prediction);
    debugLog("Queued prediction, queue size:", queue.length);

    if (queue.length >= CONFIG.batchSize) {
      flush();
    } else if (!flushTimer) {
      flushTimer = setTimeout(flush, CONFIG.flushInterval);
    }
  }

  function flush() {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (queue.length === 0) return;

    var batch = queue.splice(0, CONFIG.batchSize);
    debugLog("Flushing", batch.length, "predictions");

    sendToServer("/ingest/predictions/batch", { predictions: batch }, function (err) {
      if (err) {
        // Put back in queue on failure
        queue = batch.concat(queue);
        debugLog("Flush failed, re-queued", batch.length, "items");
      }
    });
  }

  // ── Generate unique request ID ──────────────────────
  function generateId() {
    return "cp-" + Date.now().toString(36) + "-" + Math.random().toString(36).substr(2, 8);
  }

  // ── Auto-capture: intercept fetch ───────────────────
  function setupAutoCapture() {
    if (!CONFIG.autoCapture) return;

    // Intercept fetch()
    var originalFetch = window.fetch;
    if (originalFetch) {
      window.fetch = function (url, options) {
        var startTime = Date.now();
        var urlStr = typeof url === "string" ? url : url.url || "";

        return originalFetch.apply(this, arguments).then(function (response) {
          tryCapture(urlStr, options, response.clone(), startTime);
          return response;
        });
      };
      debugLog("Auto-capture enabled for fetch()");
    }

    // Intercept XMLHttpRequest
    var originalXHROpen = XMLHttpRequest.prototype.open;
    var originalXHRSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url) {
      this._cpUrl = url;
      this._cpMethod = method;
      return originalXHROpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function (body) {
      var self = this;
      var startTime = Date.now();

      var originalOnReady = this.onreadystatechange;
      this.onreadystatechange = function () {
        if (self.readyState === 4) {
          tryCaptureXHR(self, body, startTime);
        }
        if (originalOnReady) originalOnReady.apply(this, arguments);
      };

      return originalXHRSend.apply(this, arguments);
    };
    debugLog("Auto-capture enabled for XMLHttpRequest");
  }

  function shouldCapture(url) {
    // Don't capture our own calls to ClearPulse
    if (url.indexOf(CONFIG.serverUrl) !== -1) return false;
    if (url.indexOf("clearpulse") !== -1) return false;

    // If specific endpoints are configured, only capture those
    if (CONFIG.captureEndpoints.length > 0) {
      for (var i = 0; i < CONFIG.captureEndpoints.length; i++) {
        if (url.indexOf(CONFIG.captureEndpoints[i].trim()) !== -1) return true;
      }
      return false;
    }

    // Default: capture common ML prediction patterns
    var mlPatterns = ["/predict", "/inference", "/score", "/classify", "/forecast", "/recommend", "/api/ml", "/model/"];
    for (var j = 0; j < mlPatterns.length; j++) {
      if (url.toLowerCase().indexOf(mlPatterns[j]) !== -1) return true;
    }

    return false;
  }

  function tryCapture(url, options, response, startTime) {
    if (!shouldCapture(url)) return;
    if (!CONFIG.modelId) return;

    var latency = Date.now() - startTime;
    var requestBody = null;

    try {
      if (options && options.body) {
        requestBody = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
      }
    } catch (e) { }

    response.json().then(function (responseData) {
      var prediction = {
        model_id: CONFIG.modelId,
        input_data: requestBody || {},
        prediction: responseData || {},
        latency_ms: latency,
        request_id: generateId(),
        segment: "production",
      };

      enqueue(prediction);
      debugLog("Auto-captured:", url, "latency:", latency + "ms");
    }).catch(function () {
      debugLog("Could not parse response for", url);
    });
  }

  function tryCaptureXHR(xhr, body, startTime) {
    if (!shouldCapture(xhr._cpUrl || "")) return;
    if (!CONFIG.modelId) return;

    var latency = Date.now() - startTime;
    var requestBody = null;
    var responseData = null;

    try { requestBody = body ? JSON.parse(body) : {}; } catch (e) { }
    try { responseData = JSON.parse(xhr.responseText || "{}"); } catch (e) { }

    var prediction = {
      model_id: CONFIG.modelId,
      input_data: requestBody || {},
      prediction: responseData || {},
      latency_ms: latency,
      request_id: generateId(),
      segment: "production",
    };

    enqueue(prediction);
    debugLog("Auto-captured (XHR):", xhr._cpUrl, "latency:", latency + "ms");
  }

  // ── Public API ──────────────────────────────────────
  var ClearPulse = {

    // Manual log — call this from your code
    log: function (data) {
      if (!CONFIG.modelId && !data.model_id) {
        console.warn("[ClearPulse] No model_id set. Use data-model attribute or pass model_id.");
        return;
      }

      var prediction = {
        model_id: data.model_id || CONFIG.modelId,
        input_data: data.inputs || data.input_data || {},
        prediction: data.outputs || data.prediction || {},
        actual: data.actual || null,
        latency_ms: data.latency_ms || null,
        request_id: data.request_id || generateId(),
        segment: data.segment || "production",
      };

      enqueue(prediction);
      return prediction.request_id;
    },

    // Log ground truth
    logActual: function (requestId, actual) {
      sendToServer("/ingest/actuals", [{ request_id: requestId, actual: actual }]);
    },

    // Log a batch
    logBatch: function (predictions) {
      var batch = predictions.map(function (p) {
        return {
          model_id: p.model_id || CONFIG.modelId,
          input_data: p.inputs || p.input_data || {},
          prediction: p.outputs || p.prediction || {},
          actual: p.actual || null,
          request_id: p.request_id || generateId(),
          segment: p.segment || "production",
        };
      });
      sendToServer("/ingest/predictions/batch", { predictions: batch });
    },

    // Force flush the queue
    flush: flush,

    // Update config at runtime
    configure: function (opts) {
      Object.keys(opts).forEach(function (key) {
        CONFIG[key] = opts[key];
      });
      debugLog("Config updated:", CONFIG);
    },

    // Get current config
    getConfig: function () {
      return Object.assign({}, CONFIG);
    },
  };

  // ── Initialize ──────────────────────────────────────
  setupAutoCapture();

  // Flush on page unload
  window.addEventListener("beforeunload", flush);

  // Expose globally
  window.ClearPulse = ClearPulse;

  debugLog("Initialized. Server:", CONFIG.serverUrl, "Model:", CONFIG.modelId, "Auto-capture:", CONFIG.autoCapture);

})();
