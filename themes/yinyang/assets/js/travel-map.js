// 旅行地图
document.addEventListener("DOMContentLoaded", function () {
    var dataEl = document.getElementById('travel-map-data');
    var mapEl = document.getElementById('travel-map');
    if (!dataEl || !mapEl || typeof L === 'undefined') return;

    var data = JSON.parse(dataEl.textContent);
    var spots = data.spots;
    if (!Array.isArray(spots) || spots.length === 0) return;

    var CHINA_BOUNDS = L.latLngBounds([17.5, 73.0], [54.0, 135.5]);
    var MAX_BOUNDS = L.latLngBounds([0.0, 60.0], [62.0, 150.0]);

    var map = L.map('travel-map', {
        minZoom: 2.5,
        maxZoom: 9,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        scrollWheelZoom: false,
        zoomControl: false,
        attributionControl: false,
        maxBounds: MAX_BOUNDS,
        maxBoundsViscosity: 0.85
    });

    function fitChina(animate) {
        if (animate) {
            map.flyToBounds(CHINA_BOUNDS, { padding: [16, 16], duration: 0.55 });
        } else {
            map.fitBounds(CHINA_BOUNDS, { padding: [16, 16], animate: false });
        }
    }

    fitChina(false);

    L.control.attribution({ prefix: false })
        .addAttribution('边界数据 &copy; <a href="http://datav.aliyun.com/portal/school/atlas/area_selector" target="_blank" rel="noopener">DataV.GeoAtlas</a>')
        .addTo(map);

    function currentTheme() {
        return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    var REGION_STYLE = {
        light: {
            base:         { fillColor: '#ebebeb', fillOpacity: 1, color: '#ffffff', weight: 1,   opacity: 1 },
            baseHover:    { fillColor: '#dcdcdc', fillOpacity: 1, color: '#ffffff', weight: 1.2, opacity: 1 },
            visited:      { fillColor: '#86efac', fillOpacity: 1, color: '#ffffff', weight: 1,   opacity: 1 },
            visitedHover: { fillColor: '#4ade80', fillOpacity: 1, color: '#ffffff', weight: 1.2, opacity: 1 },
            seaLine:      { fillColor: '#c4c4c4', fillOpacity: 0.7, color: '#c4c4c4', weight: 0.8, opacity: 0.7 }
        },
        dark: {
            base:         { fillColor: '#2a2a2a', fillOpacity: 1, color: '#1a1a1a', weight: 1,   opacity: 1 },
            baseHover:    { fillColor: '#3a3a3a', fillOpacity: 1, color: '#1a1a1a', weight: 1.2, opacity: 1 },
            visited:      { fillColor: '#166534', fillOpacity: 1, color: '#1a1a1a', weight: 1,   opacity: 1 },
            visitedHover: { fillColor: '#15803d', fillOpacity: 1, color: '#1a1a1a', weight: 1.2, opacity: 1 },
            seaLine:      { fillColor: '#4a4a4a', fillOpacity: 0.7, color: '#4a4a4a', weight: 0.8, opacity: 0.7 }
        }
    };

    var visitedProvinces = {};
    spots.forEach(function (spot) {
        if (spot.adcode) {
            visitedProvinces[Math.floor(spot.adcode / 10000) * 10000] = true;
        }
    });

    function isSeaBoundary(feature) {
        var props = feature && feature.properties;
        return !props || !props.name || props.adcode === '100000_JD';
    }

    function styleFor(feature, hovered) {
        var theme = REGION_STYLE[currentTheme()];
        if (isSeaBoundary(feature)) return theme.seaLine;
        var isVisited = Boolean(visitedProvinces[feature.properties.adcode]);
        if (hovered) return isVisited ? theme.visitedHover : theme.baseHover;
        return isVisited ? theme.visited : theme.base;
    }

    var regionLayer = null;
    var hoveredProvinceLayer = null;

    var chinaGeo = data.regions;
    if (chinaGeo) {
        regionLayer = L.geoJSON(chinaGeo, {
            style: function (feature) {
                return styleFor(feature, false);
            },
            onEachFeature: function (feature, layer) {
                if (isSeaBoundary(feature)) {
                    layer.options.interactive = false;
                    return;
                }

                layer.bindTooltip(feature.properties.name, {
                    sticky: true,
                    direction: 'top',
                    offset: L.point(0, -10),
                    opacity: 1,
                    className: 'travel-region-tip'
                });

                layer.on('mouseover', function () {
                    hoveredProvinceLayer = layer;
                    layer.setStyle(styleFor(feature, true));
                });

                layer.on('mouseout', function () {
                    if (hoveredProvinceLayer === layer) {
                        hoveredProvinceLayer = null;
                    }
                    layer.setStyle(styleFor(feature, false));
                });

                layer.on('click', function () {
                    map.closePopup();
                    map.flyToBounds(layer.getBounds(), {
                        padding: [36, 36],
                        maxZoom: 7.5,
                        duration: 0.55
                    });
                });
            }
        }).addTo(map);
        regionLayer.bringToBack();
    }

    new MutationObserver(function () {
        if (!regionLayer) return;
        regionLayer.eachLayer(function (layer) {
            layer.setStyle(styleFor(layer.feature, layer === hoveredProvinceLayer));
        });
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // 左上角控件：回到初始视角 + 缩放
    var HomeControl = L.Control.extend({
        options: { position: 'topleft' },
        onAdd: function () {
            var btn = L.DomUtil.create('button', 'home-button');
            btn.type = 'button';
            btn.setAttribute('aria-label', '回到初始视角');
            btn.title = '回到初始视角';
            btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>';

            L.DomEvent.disableClickPropagation(btn);
            L.DomEvent.disableScrollPropagation(btn);
            L.DomEvent.on(btn, 'click', function (e) {
                L.DomEvent.stop(e);
                map.closePopup();
                fitChina(true);
            });
            return btn;
        }
    });
    map.addControl(new HomeControl());
    L.control.zoom({ position: 'topleft' }).addTo(map);

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function buildPopupHtml(spot) {
        var html = '<div class="travel-popup-card">';
        html += '<div class="travel-popup-head">';
        html += '<span class="travel-popup-name">' + escapeHtml(spot.name) + '</span>';
        html += '</div>';

        if (Array.isArray(spot.posts) && spot.posts.length > 0) {
            html += '<ul class="travel-popup-posts">';
            spot.posts.forEach(function (post) {
                html += '<li><a href="' + escapeHtml(post.url) + '">' + escapeHtml(post.title) + '</a></li>';
            });
            html += '</ul>';
        } else {
            html += '<p class="travel-popup-empty">暂无游记</p>';
        }

        html += '</div>';
        return html;
    }

    function getMarkerNode(marker) {
        var el = marker.getElement();
        return el ? el.querySelector('.travel-marker') : null;
    }

    var activeMarker = null;
    var markerGroup = L.featureGroup();

    spots.forEach(function (spot) {
        if (typeof spot.lat !== 'number' || typeof spot.lon !== 'number') return;

        var icon = L.divIcon({
            className: 'travel-marker-icon',
            html: '<div class="travel-marker"><span class="travel-marker-halo"></span><span class="travel-marker-dot"></span></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            popupAnchor: [0, -10]
        });

        var marker = L.marker([spot.lat, spot.lon], {
            icon: icon,
            alt: spot.name,
            riseOnHover: true
        });

        marker.bindTooltip(spot.name, {
            permanent: false,
            direction: 'top',
            offset: L.point(0, -12),
            opacity: 1,
            className: 'travel-label'
        });

        marker.bindPopup(buildPopupHtml(spot), {
            className: 'travel-popup',
            closeButton: true,
            autoPanPadding: L.point(24, 24)
        });

        marker.on('mouseover', function () {
            if (hoveredProvinceLayer) {
                hoveredProvinceLayer.closeTooltip();
            }
            marker.setZIndexOffset(1000);
            if (marker.isPopupOpen()) {
                marker.closeTooltip();
            }
        });

        marker.on('mouseout', function () {
            marker.setZIndexOffset(activeMarker === marker ? 500 : 0);
        });

        marker.on('click', function (e) {
            L.DomEvent.stopPropagation(e);
            marker.closeTooltip();
        });

        marker.on('popupopen', function () {
            activeMarker = marker;
            marker.closeTooltip();
            marker.setZIndexOffset(500);
            var node = getMarkerNode(marker);
            if (node) node.classList.add('is-active');
        });

        marker.on('popupclose', function () {
            if (activeMarker === marker) {
                activeMarker = null;
            }
            marker.setZIndexOffset(0);
            var node = getMarkerNode(marker);
            if (node) node.classList.remove('is-active');
        });

        markerGroup.addLayer(marker);
    });

    map.addLayer(markerGroup);
});
