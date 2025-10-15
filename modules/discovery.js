// Data Discovery Module
export class DataDiscovery {
    constructor() {
        this.mockDatasets = [];
        this.connectors = {
            arcgis: new ArcGISConnector(),
            wfs: new WFSConnector(),
            osm: new OSMConnector(),
            ckan: new CKANConnector(),
            // Added placeholder connectors for AI-identified sources
            epa: new EPADatasetConnector(),
            blm: new BLMDatasetConnector(),
            usgs: new USGSDatasetConnector(),
            // New data sources
            grantsgov: new GrantsGovConnector(),
            hud: new HUDConnector(),
            ngs: new NGSConnector(),
            nsps: new NSPSConnector(),
            unwto: new UNWTOConnector(),
            worldbank: new WorldBankConnector(),
            mrds: new MRDSConnector(),
            unitednations: new UnitedNationsConnector()
        };
        // Initialize WebsimSocket for database storage
        this.room = new WebsimSocket();
    }

    // This method now only filters mock data. AI search is handled directly by AIProcessor.
    async searchDatasets(query, sources = ['arcgis', 'wfs', 'osm', 'ckan', 'epa', 'blm', 'usgs', 'grantsgov', 'hud', 'ngs', 'nsps', 'unwto', 'worldbank', 'mrds', 'unitednations']) {
        const results = this.mockDatasets.filter(dataset => {
            const matchesQuery = dataset.title.toLowerCase().includes(query.toLowerCase()) ||
                                dataset.description.toLowerCase().includes(query.toLowerCase()) ||
                                dataset.tags.some(tag => tag.toLowerCase().includes(query.toLowerCase()));
            
            const matchesSource = sources.includes(dataset.source.toLowerCase()); // Ensure source matching is case-insensitive
            
            return matchesQuery && matchesSource;
        });

        return results.slice(0, 20);
    }

    async fetchDatasetData(dataset) {
        // Simulate fetching actual GIS data from external sources
        try {
            // In a real implementation, this would fetch from the actual API
            // For now, we'll simulate with AI-generated sample data
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `Generate realistic GeoJSON sample data for a geospatial dataset. The data should be valid GeoJSON with appropriate properties based on the dataset type.

Return JSON in this format:
{
  "type": "FeatureCollection",
  "name": "dataset_name", 
  "features": [
    {
      "type": "Feature",
      "properties": { "realistic": "properties" },
      "geometry": { "valid": "GeoJSON geometry" }
    }
  ],
  "metadata": {
    "recordCount": 123,
    "bounds": [minLng, minLat, maxLng, maxLat],
    "crs": "EPSG:4326"
  }
}`
                    },
                    {
                        role: "user",
                        content: `Generate sample data for dataset: "${dataset.title}" of type ${dataset.format} containing data about: ${dataset.description.substring(0, 100)}`
                    }
                ],
                json: true
            });

            return JSON.parse(completion.content);
            
        } catch (error) {
            console.error('Failed to fetch dataset data:', error);
            throw new Error('Failed to fetch dataset data from external source');
        }
    }

    async addToDatabase(dataset, databaseName, userData) {
        try {
            // Fetch the actual data from the external source
            const gisData = await this.fetchDatasetData(dataset);
            
            // Create a database record using WebsimSocket
            const databaseRecord = await this.room.collection('geospatial_database').create({
                name: databaseName,
                sourceDataset: dataset,
                data: gisData,
                metadata: {
                    originalSource: dataset.source,
                    originalUrl: dataset.downloadUrl || dataset.apiEndpoint,
                    importedAt: new Date().toISOString(),
                    recordCount: gisData.metadata?.recordCount || gisData.features?.length || 0,
                    format: dataset.format,
                    bounds: dataset.bounds,
                    crs: gisData.metadata?.crs || 'EPSG:4326'
                },
                tags: dataset.tags,
                description: `Imported from ${dataset.source}: ${dataset.description}`,
                isPublic: false
            });

            return databaseRecord;
            
        } catch (error) {
            console.error('Failed to add to database:', error);
            throw new Error('Failed to add dataset to database');
        }
    }

    async getUserDatabases() {
        // Get all databases created by the current user
        const databases = this.room.collection('geospatial_database').getList();
        return databases.reverse(); // Show newest first
    }

    async deleteDatabase(databaseId) {
        try {
            await this.room.collection('geospatial_database').delete(databaseId);
            return true;
        } catch (error) {
            console.error('Failed to delete database:', error);
            throw new Error('Failed to delete database');
        }
    }

    async getDatasetPreview(dataset) {
        await this.delay(600);

        // Construct a more relevant preview based on the actual dataset properties
        return {
            id: dataset.id, // Use the original dataset ID
            recordCount: dataset.recordCount || (Math.floor(Math.random() * 100000) + 1000),
            format: dataset.format,
            crs: 'EPSG:4326', // Assume standard CRS for preview
            lastUpdated: dataset.lastUpdated || 'N/A',
            sample: {
                type: "FeatureCollection",
                features: [{
                    type: "Feature",
                    properties: {
                        name: `Sample from ${dataset.title}`,
                        category: dataset.tags[0] || "Geospatial Data",
                        description_snippet: dataset.description.substring(0, 50) + "...",
                        quality: dataset.quality
                    },
                    geometry: {
                        type: "Point",
                        // Use a generic point if dataset bounds are too complex for a single point, or infer a center
                        coordinates: dataset.bounds ? [(dataset.bounds[0] + dataset.bounds[2]) / 2, (dataset.bounds[1] + dataset.bounds[3]) / 2] : [-122.4194, 37.7749]
                    }
                }]
            }
        };
    }

    async refresh() {
        await this.delay(1000);
        // Refresh data from all connectors
        for (const [name, connector] of Object.entries(this.connectors)) {
            try {
                await connector.refresh();
            } catch (error) {
                console.warn(`Failed to refresh ${name}:`, error);
            }
        }
    }

    loadMockDatasets() {
        this.mockDatasets = [
            {
                id: 'ds001',
                title: 'San Francisco Building Footprints',
                description: 'Comprehensive building footprint data for San Francisco including height, use, and construction date information.',
                source: 'arcgis',
                format: 'GeoJSON',
                quality: 'high',
                tags: ['buildings', 'san-francisco', 'footprints'],
                bounds: [-122.51, 37.71, -122.35, 37.83],
                downloadUrl: 'https://example.com/sf-buildings.geojson',
                apiEndpoint: 'https://services.arcgis.com/sf/buildings/FeatureServer/0',
                recordCount: 285000,
                lastUpdated: '2024-01-15',
                license: 'Public Domain'
            },
            {
                id: 'ds002',
                title: 'California Wildfire Perimeters 2023',
                description: 'Historical wildfire perimeter boundaries in California for the 2023 fire season.',
                source: 'wfs',
                format: 'Shapefile',
                quality: 'high',
                tags: ['wildfire', 'california', 'boundaries'],
                bounds: [-124.4, 32.5, -114.1, 42.0],
                downloadUrl: 'https://example.com/ca-wildfires-2023.zip',
                apiEndpoint: 'https://gis.fire.ca.gov/wfs',
                recordCount: 8743,
                lastUpdated: '2023-12-31',
                license: 'CC BY 4.0'
            },
            {
                id: 'ds003',
                title: 'OpenStreetMap Road Network - Bay Area',
                description: 'Complete road network data extracted from OpenStreetMap for the San Francisco Bay Area.',
                source: 'osm',
                format: 'GeoPackage',
                quality: 'medium',
                tags: ['roads', 'transportation', 'bay-area'],
                bounds: [-123.0, 37.2, -121.5, 38.0],
                downloadUrl: 'https://download.geofabrik.de/north-america/us/california/bay-area-latest.osm.pbf',
                apiEndpoint: 'https://overpass-api.de/api/interpreter',
                recordCount: 1250000,
                lastUpdated: '2024-01-20',
                license: 'ODbL'
            },
            {
                id: 'ds004',
                title: 'US Census Tracts 2020',
                description: 'Census tract boundaries with demographic data from the 2020 US Census.',
                source: 'ckan',
                format: 'GeoJSON',
                quality: 'high',
                tags: ['census', 'demographics', 'boundaries'],
                bounds: [-179.0, 17.0, 179.0, 71.0],
                downloadUrl: 'https://www2.census.gov/geo/tiger/GENZ2020/shp/cb_2020_us_tract_500k.zip',
                apiEndpoint: 'https://api.census.gov/data/2020/dec/pl',
                recordCount: 84414,
                lastUpdated: '2020-12-01',
                license: 'Public Domain'
            },
            {
                id: 'ds005',
                title: 'Global Urban Landcover',
                description: 'Satellite-derived urban landcover classification at 10m resolution.',
                source: 'arcgis',
                format: 'COG',
                quality: 'medium',
                tags: ['landcover', 'urban', 'satellite'],
                bounds: [-180.0, -60.0, 180.0, 85.0],
                downloadUrl: 'https://example.com/global-urban-landcover.tif',
                apiEndpoint: 'https://services.arcgis.com/global/landcover/ImageServer',
                recordCount: null, // Raster data
                lastUpdated: '2023-06-15',
                license: 'CC BY-SA 4.0'
            },
            // Mock data for new sources
            {
                id: 'ds006',
                title: 'National Geodetic Survey (NGS) Benchmarks',
                description: 'Geodetic control points and benchmarks maintained by the National Geodetic Survey, crucial for accurate positioning.',
                source: 'ngs',
                format: 'CSV',
                quality: 'high',
                tags: ['geodetic', 'survey', 'control points'],
                bounds: [-125.0, 24.0, -66.0, 49.0],
                downloadUrl: 'https://www.ngs.noaa.gov/PUBS_LIB/NGSData.csv',
                apiEndpoint: 'https://geodesy.noaa.gov/api',
                recordCount: 1500000,
                lastUpdated: '2024-02-10',
                license: 'Public Domain'
            },
            {
                id: 'ds007',
                title: 'HUD Assisted Housing Properties',
                description: 'Locations and details of housing properties receiving assistance from the Department of Housing and Urban Development.',
                source: 'hud',
                format: 'GeoJSON',
                quality: 'medium',
                tags: ['housing', 'HUD', 'community'],
                bounds: [-125.0, 24.0, -66.0, 49.0],
                downloadUrl: 'https://hudgis.maps.arcgis.com/datasets/assisted_housing.geojson',
                apiEndpoint: 'https://hudgis.maps.arcgis.com/arcgis/rest/services/HUD/FeatureServer/0',
                recordCount: 120000,
                lastUpdated: '2023-11-01',
                license: 'Public Domain'
            },
            {
                id: 'ds008',
                title: 'World Bank Poverty Indicators by Country',
                description: 'Global dataset of poverty and economic development indicators, geolocated by country centroids.',
                source: 'worldbank',
                format: 'CSV',
                quality: 'high',
                tags: ['development', 'economy', 'global', 'poverty'],
                bounds: [-180.0, -90.0, 180.0, 90.0],
                downloadUrl: 'https://data.worldbank.org/indicator/poverty-data.csv',
                apiEndpoint: 'https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL',
                recordCount: 214,
                lastUpdated: '2024-01-28',
                license: 'CC BY 4.0'
            },
            {
                id: 'ds009',
                title: 'USGS Stream Gage Locations - National',
                description: 'Locations of active and historical stream gaging stations operated by the U.S. Geological Survey.',
                source: 'usgs',
                format: 'GeoJSON',
                quality: 'high',
                tags: ['usgs', 'hydrology', 'rivers', 'water'],
                bounds: [-125.0, 24.0, -66.0, 49.0],
                downloadUrl: 'https://waterdata.usgs.gov/nwis/gaj_data/usgs_gages.geojson',
                apiEndpoint: 'https://waterservices.usgs.gov/nwis/site/',
                recordCount: 100000,
                lastUpdated: '2024-03-10',
                license: 'Public Domain'
            },
            {
                id: 'ds010',
                title: 'MRDS Global Metallic Mineral Deposits',
                description: 'Database of metallic mineral occurrences, deposits, and mines compiled by the Mineral Resources Data System (MRDS).',
                source: 'mrds',
                format: 'CSV',
                quality: 'high',
                tags: ['mineral resources', 'geology', 'mining', 'metallic'],
                bounds: [-180.0, -90.0, 180.0, 90.0],
                downloadUrl: 'https://mrds.usgs.gov/metallic_deposits_global.csv',
                apiEndpoint: 'https://mrds.usgs.gov/api/v1/metallic',
                recordCount: 150000,
                lastUpdated: '2023-11-05',
                license: 'Public Domain'
            },
            {
                id: 'ds011',
                title: 'UN World Urbanization Prospects Data',
                description: 'Geospatial data on urban and rural populations, demographic trends, and city population projections from the United Nations.',
                source: 'unitednations',
                format: 'GeoJSON',
                quality: 'medium',
                tags: ['urbanization', 'demographics', 'population', 'global', 'un'],
                bounds: [-180.0, -90.0, 180.0, 90.0],
                downloadUrl: 'https://population.un.org/wup/data/WUP2018_urban_areas.geojson',
                apiEndpoint: 'https://population.un.org/wup/api/v1',
                recordCount: 2000,
                lastUpdated: '2023-09-20',
                license: 'CC BY 3.0 IGO'
            }
        ];
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Connector Classes
class ArcGISConnector {
    async refresh() {
        // Simulate ArcGIS REST API calls
        await new Promise(resolve => setTimeout(resolve, 500));
        console.log('ArcGIS connector refreshed');
    }
}

class WFSConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 400));
        console.log('WFS connector refreshed');
    }
}

class OSMConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 600));
        console.log('OSM connector refreshed');
    }
}

class CKANConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 300));
        console.log('CKAN connector refreshed');
    }
}

// Placeholder connectors for AI-identified sources
class EPADatasetConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 700));
        console.log('EPA Dataset connector refreshed');
    }
}

class BLMDatasetConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 650));
        console.log('BLM Dataset connector refreshed');
    }
}

class USGSDatasetConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 550));
        console.log('USGS Dataset connector refreshed');
    }
}

// New Connector Classes
class GrantsGovConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 800));
        console.log('Grants.gov connector refreshed');
    }
}

class HUDConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 600));
        console.log('HUD connector refreshed');
    }
}

class NGSConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 750));
        console.log('NGS connector refreshed');
    }
}

class NSPSConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 450));
        console.log('NSPS connector refreshed');
    }
}

class UNWTOConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 900));
        console.log('UNWTO connector refreshed');
    }
}

class WorldBankConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 700));
        console.log('World Bank connector refreshed');
    }
}

class MRDSConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 600));
        console.log('MRDS connector refreshed');
    }
}

class UnitedNationsConnector {
    async refresh() {
        await new Promise(resolve => setTimeout(resolve, 750));
        console.log('United Nations connector refreshed');
    }
}