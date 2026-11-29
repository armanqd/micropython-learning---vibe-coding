/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "7138d477ae255a89a7993c7112e6f153"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3a7c24cc208c1e413f8028c03e283692"
  }, {
    "url": "pwa-192x192.png",
    "revision": "bfc2772281e1b07ee7c9e675667aa267"
  }, {
    "url": "index.html",
    "revision": "0677310d9c3019d6e8647809793a6c9b"
  }, {
    "url": "icon.svg",
    "revision": "f1339f99bf269349c1e21c687ec74b49"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "890da7fe673ba33d43596913b12ec7bc"
  }, {
    "url": "assets/purify.es-BQJV6A36.js",
    "revision": null
  }, {
    "url": "assets/index.es-DjEauEXc.js",
    "revision": null
  }, {
    "url": "assets/index-DYw9upUg.css",
    "revision": null
  }, {
    "url": "assets/index-D0IQ3hZJ.js",
    "revision": null
  }, {
    "url": "assets/html2canvas-CvzEPDFp.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "890da7fe673ba33d43596913b12ec7bc"
  }, {
    "url": "icon.svg",
    "revision": "f1339f99bf269349c1e21c687ec74b49"
  }, {
    "url": "pwa-192x192.png",
    "revision": "bfc2772281e1b07ee7c9e675667aa267"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3a7c24cc208c1e413f8028c03e283692"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "7138d477ae255a89a7993c7112e6f153"
  }, {
    "url": "manifest.webmanifest",
    "revision": "d97d064b62cef89c53aafc335cf9208f"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
