// Map Management Module with Mapbox GL
export class MapManager {
    constructor() {
        this.map = null;
        this.layers = {
            datasets: [],
            boundaries: null,
            heatmap: null
        };
        this.markers = [];
        this.currentResults = [];
        this.rotationAnimation = null;
        this.accessToken = 'pk.eyJ1IjoibGFuZHN1cnZleW9ycyIsImEiOiJjbDU4cWpvYTgyNjNqM2NuenJmcGFycTZ0In0.69FMq1KPuwZs0Btd7-sSnw';
    }

    initializeMap(containerId) {
        // Set Mapbox access token
        mapboxgl.accessToken = this.accessToken;

        // Initialize Mapbox GL map with 3D globe
        this.map = new mapboxgl.Map({
            container: containerId,
            style: 'mapbox://styles/landsurveyors/cmdxseqnc009m01s7f8thbezd',
            center: [0, 0],
            zoom: 1.5,
            projection: 'globe',
            maxZoom: 18,
            minZoom: 1
        });

        this.map.on('load', () => {
            this.initializeLayers();
            this.startAutoRotation();
            this.setupMapEvents();
        });

        // Add navigation controls
        this.map.addControl(new mapboxgl.NavigationControl());
        this.map.addControl(new mapboxgl.FullscreenControl());
    }

    startAutoRotation() {
        // Auto-rotate the globe horizontally along the equator
        let lng = 0;
        const rotateSpeed = 0.1; // degrees per frame

        const rotate = () => {
            lng += rotateSpeed;
            if (lng > 360) lng = 0;
            
            this.map.easeTo({
                center: [lng, 0],
                duration: 100,
                easing: t => t
            });
            
            this.rotationAnimation = requestAnimationFrame(rotate);
        };

        // Start rotation after a delay
        setTimeout(() => {
            if (this.map.getZoom() < 3) {
                rotate();
            }
        }, 2000);
    }

    stopAutoRotation() {
        if (this.rotationAnimation) {
            cancelAnimationFrame(this.rotationAnimation);
            this.rotationAnimation = null;
        }
    }

    initializeLayers() {
        // Add dataset markers source if it doesn't exist
        if (!this.map.getSource('dataset-markers')) {
            this.map.addSource('dataset-markers', {
                type: 'geojson',
                data: {
                    type: 'FeatureCollection',
                    features: []
                }
            });
        }

        // Add dataset markers layer if it doesn't exist
        if (!this.map.getLayer('dataset-markers')) {
            this.map.addLayer({
                id: 'dataset-markers',
                type: 'circle',
                source: 'dataset-markers',
                paint: {
                    'circle-radius': [
                        'interpolate',
                        ['linear'],
                        ['zoom'],
                        1, 3,
                        5, 8,
                        10, 15
                    ],
                    'circle-color': [
                        'case',
                        ['==', ['get', 'quality'], 'high'], '#10b981',
                        ['==', ['get', 'quality'], 'medium'], '#f59e0b',
                        '#ef4444'
                    ],
                    'circle-opacity': 0.8,
                    'circle-stroke-width': 2,
                    'circle-stroke-color': '#ffffff'
                }
            });
        }

        // Add dataset labels if it doesn't exist
        if (!this.map.getLayer('dataset-labels')) {
            this.map.addLayer({
                id: 'dataset-labels',
                type: 'symbol',
                source: 'dataset-markers',
                layout: {
                    'text-field': ['get', 'title'],
                    'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
                    'text-size': 12,
                    'text-offset': [0, 2],
                    'text-anchor': 'top'
                },
                paint: {
                    'text-color': '#ffffff',
                    'text-halo-color': '#000000',
                    'text-halo-width': 1
                },
                minzoom: 5
            });
        }
    }

    setupMapEvents() {
        // Stop rotation on user interaction
        this.map.on('mousedown', () => this.stopAutoRotation());
        this.map.on('touchstart', () => this.stopAutoRotation());
        
        // Restart rotation when zoomed out and idle
        this.map.on('idle', () => {
            if (this.map.getZoom() < 3 && !this.rotationAnimation) {
                setTimeout(() => this.startAutoRotation(), 3000);
            }
        });

        // Handle dataset marker clicks
        this.map.on('click', 'dataset-markers', (e) => {
            const feature = e.features[0];
            const dataset = this.currentResults.find(d => d.id === feature.properties.id);
            if (dataset) {
                this.showDatasetPopup(dataset, e.lngLat);
            }
        });

        // Change cursor on hover
        this.map.on('mouseenter', 'dataset-markers', () => {
            this.map.getCanvas().style.cursor = 'pointer';
        });

        this.map.on('mouseleave', 'dataset-markers', () => {
            this.map.getCanvas().style.cursor = '';
        });
    }

    updateDatasetMarkers(datasets) {
        this.currentResults = datasets;

        const features = datasets.map(dataset => {
            let coords = [Math.random() * 360 - 180, Math.random() * 180 - 90];
            if (dataset.bounds && dataset.bounds.length === 4) {
                coords = [(dataset.bounds[0] + dataset.bounds[2]) / 2, (dataset.bounds[1] + dataset.bounds[3]) / 2];
            } else if (dataset.centroid && dataset.centroid.length === 2) {
                coords = dataset.centroid;
            }

            return {
                type: 'Feature',
                properties: {
                    id: dataset.id,
                    title: dataset.title,
                    type: dataset.format,
                    source: dataset.source,
                    quality: dataset.quality
                },
                geometry: {
                    type: 'Point',
                    coordinates: coords
                }
            };
        });

        const source = this.map.getSource('dataset-markers');
        if (source) {
            source.setData({
                type: 'FeatureCollection',
                features: features
            });
        } else {
            console.error('Mapbox GL source "dataset-markers" not found.');
        }
    }

    showDatasetPopup(dataset, lngLat) {
        const popup = new mapboxgl.Popup({
            closeButton: true,
            closeOnClick: false,
            className: 'custom-popup'
        })
        .setLngLat(lngLat)
        .setHTML(`
            <div class="bg-gray-800 text-white p-4 rounded-lg min-w-64">
                <h4 class="font-semibold mb-2">${dataset.title}</h4>
                <div class="grid grid-cols-2 gap-2 text-xs mb-3">
                    <div>
                        <span class="text-gray-400">Source:</span>
                        <span class="ml-1">${dataset.source}</span>
                    </div>
                    <div>
                        <span class="text-gray-400">Format:</span>
                        <span class="ml-1">${dataset.format}</span>
                    </div>
                    <div>
                        <span class="text-gray-400">Quality:</span>
                        <span class="ml-1 px-1 py-0.5 rounded text-xs bg-${dataset.quality === 'high' ? 'green' : dataset.quality === 'medium' ? 'yellow' : 'red'}-600">
                            ${dataset.quality}
                        </span>
                    </div>
                </div>
                <div class="mb-3">
                    <div class="text-xs text-gray-400 mb-1">Data URL:</div>
                    <div class="text-xs font-mono bg-gray-900 p-2 rounded break-all">
                        ${dataset.downloadUrl || dataset.apiEndpoint || 'N/A'}
                    </div>
                </div>
                <div class="flex space-x-2">
                    <button onclick="app.previewDataset('${dataset.id}')" 
                            class="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-sm transition-colors">
                        Preview
                    </button>
                    <button onclick="app.showAddToDatabaseModal('${dataset.id}')" 
                            class="flex-1 px-3 py-2 bg-green-600 hover:bg-green-700 rounded text-sm transition-colors">
                        Add to DB
                    </button>
                </div>
            </div>
        `)
        .addTo(this.map);
    }

    flyToLocation(coords, zoom = 12) {
        this.stopAutoRotation();
        
        this.map.flyTo({
            center: coords,
            zoom: zoom,
            duration: 2000,
            essential: true
        });
    }

    displaySearchResults(results) {
        // Clear existing markers and display new results
        this.updateDatasetMarkers(results);
        
        if (results.length === 0) return;

        // Fit map to show results if there are bounds
        if (results.some(r => r.bounds && r.bounds.length === 4)) {
            const bounds = new mapboxgl.LngLatBounds();
            results.forEach(result => {
                if (result.bounds && result.bounds.length === 4) {
                    bounds.extend([result.bounds[0], result.bounds[1]]);
                    bounds.extend([result.bounds[2], result.bounds[3]]);
                }
            });
            
            this.stopAutoRotation();
            this.map.fitBounds(bounds, {
                padding: 50,
                duration: 1500
            });
        }
    }

    clearSearchResults() {
        this.updateDatasetMarkers([]); // Clear all markers
    }

    toggleLayer(layerName, visible) {
        const layerIds = {
            datasets: ['dataset-markers', 'dataset-labels'],
            boundaries: [],
            heatmap: []
        };

        if (layerIds[layerName]) {
            layerIds[layerName].forEach(layerId => {
                if (this.map.getLayer(layerId)) {
                    this.map.setLayoutProperty(
                        layerId, 
                        'visibility', 
                        visible ? 'visible' : 'none'
                    );
                }
            });
        }
    }

    selectDataset(dataset) {
        console.log('Selected dataset:', dataset);
        
        if (dataset.bounds && dataset.bounds.length === 4) {
            this.map.fitBounds([
                [dataset.bounds[0], dataset.bounds[1]],
                [dataset.bounds[2], dataset.bounds[3]]
            ]);
        } else if (dataset.centroid && dataset.centroid.length === 2) {
            this.flyToLocation(dataset.centroid, 10);
        }
    }

    selectSearchResult(dataset) {
        this.selectDataset(dataset);
        // Trigger preview automatically
        if (window.app && window.app.previewDataset) {
            window.app.previewDataset(dataset.id);
        }
    }

    handleMapClick(e) {
        const { lat, lng } = e.latlng;
        console.log('Map clicked at:', lat, lng);
    }

    updateMarkersForZoom() {
        // Mapbox GL handles this via paint properties for 'circle-radius'
    }

    updateVisibleDatasets() {
        // Update visible datasets based on current map bounds
        const bounds = this.map.getBounds();
        console.log('Map bounds updated:', bounds);
        
        // In a real application, you would query datasets within current bounds
    }

    exportMapView() {
        const bounds = this.map.getBounds();
        const center = this.map.getCenter();
        const zoom = this.map.getZoom();

        return {
            bounds: {
                north: bounds.getNorth(),
                south: bounds.getSouth(),
                east: bounds.getEast(),
                west: bounds.getWest()
            },
            center: {
                lat: center.lat,
                lng: center.lng
            },
            zoom: zoom,
            timestamp: new Date().toISOString()
        };
    }

    loadMapState(state) {
        if (state.center && state.zoom) {
            this.map.setView([state.center.lat, state.center.lng], state.zoom);
        }
    }
}