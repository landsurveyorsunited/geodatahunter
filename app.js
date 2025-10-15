// Main Application Logic
import { DataDiscovery } from './modules/discovery.js';
import { JobManager } from './modules/jobs.js';
import { AIProcessor } from './modules/ai.js';
import { MapManager } from './modules/map.js';

// Define base URL for dynamic links
window.baseUrl = window.location.origin;

class GeoHunterApp {
    constructor() {
        this.discovery = new DataDiscovery();
        this.jobManager = new JobManager();
        this.aiProcessor = new AIProcessor();
        this.mapManager = new MapManager();
        
        this.activeTab = 'discover';
        this.isLoading = false;
        this.currentSearchResults = []; // Store the currently displayed search results
        
        // Initialize WebsimSocket for real-time updates
        this.room = new WebsimSocket();
        
        this.currentDatasetContext = null;
        
        // DOM Elements for responsiveness
        this.mainSidebar = document.getElementById('mainSidebar');
        this.mobileMenuBtn = document.getElementById('mobileMenuBtn');
        this.mobileOverlay = document.getElementById('mobileOverlay');
        this.mainToolbar = document.getElementById('mainToolbar');
        this.mobileToolbarToggle = document.getElementById('mobileToolbarToggle');
        this.mainToolbarContent = document.getElementById('mainToolbarContent');
        this.savedDatabasesSidebar = document.getElementById('savedDatabasesSidebar');

        this.init();
    }

    init() {
        this.initializeUI();
        this.setupEventListeners();
        this.startDataSync();
        
        // Initialize with mock data
        this.loadMockData();
    }

    initializeUI() {
        // Initialize map
        this.mapManager.initializeMap('map');
        
        // Setup tabs
        this.setupTabs();
        
        // Update status indicators
        this.updateStatus();

        // Load initial databases if any
        this.loadUserDatabases();
    }

    setupTabs() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        const tabContents = document.querySelectorAll('.tab-content');

        tabButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const tabId = btn.id.replace('Tab', '');
                this.switchTab(tabId);
            });
        });
    }

    switchTab(tabId) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.getElementById(tabId + 'Tab').classList.add('active');

        // Update tab contents
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
            content.classList.add('hidden');
        });
        
        const targetPanel = document.getElementById(tabId + 'Panel') || 
                           document.getElementById(tabId === 'discover' ? 'discoveryPanel' : tabId + 'Panel');
        if (targetPanel) {
            targetPanel.classList.add('active');
            targetPanel.classList.remove('hidden');
        }

        this.activeTab = tabId;
        this.updateMainTitle();

        // Load grants when grants tab is opened
        if (tabId === 'grants') {
            this.loadSavedGrants();
        } else if (tabId === 'discover') {
            this.loadUserDatabases(); // Refresh databases when returning to discover tab
        }

        // Close sidebar on tab switch if on mobile
        if (window.innerWidth < 1024) {
            this.toggleMainSidebar(false);
        }
    }

    updateMainTitle() {
        const titles = {
            discover: 'Data Discovery Dashboard',
            jobs: 'Job Management Dashboard', 
            modules: 'Module Configuration Dashboard',
            grants: 'Grant Discovery Dashboard'
        };
        document.getElementById('mainTitle').textContent = titles[this.activeTab];
    }

    setupEventListeners() {
        // Search functionality
        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });

        // AI Search
        document.getElementById('aiSearchBtn').addEventListener('click', () => {
            this.handleAISearch();
        });

        // Refresh button
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refreshData();
        });

        // Export button
        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportData();
        });

        // Close preview
        document.getElementById('closePreview').addEventListener('click', () => {
            this.hidePreview();
        });

        // Layer toggles
        document.getElementById('datasetLayer').addEventListener('change', (e) => {
            this.mapManager.toggleLayer('datasets', e.target.checked);
        });

        document.getElementById('boundaryLayer').addEventListener('change', (e) => {
            this.mapManager.toggleLayer('boundaries', e.target.checked);
        });

        document.getElementById('heatmapLayer').addEventListener('change', (e) => {
            this.mapManager.toggleLayer('heatmap', e.target.checked);
        });

        // AI Grants button
        document.getElementById('aiGrantsBtn').addEventListener('click', () => {
            this.handleGrantDiscovery();
        });

        // Refresh databases button
        document.getElementById('refreshDatabases').addEventListener('click', () => {
            this.loadUserDatabases();
            this.showSuccessMessage('Databases refreshed!');
        });

        // Module configuration buttons will be handled globally
        window.app.configureModule = this.configureModule.bind(this);
        window.app.viewModuleLogs = this.viewModuleLogs.bind(this);
        window.app.showAddToDatabaseModal = this.showAddToDatabaseModal.bind(this);
        window.app.previewDataset = this.previewDataset.bind(this);
        window.app.addDatasetToDatabase = this.addDatasetToDatabase.bind(this);
        window.app.viewDatabase = this.viewDatabase.bind(this);
        window.app.saveGrant = this.saveGrant.bind(this);
        window.app.ingestDataset = this.ingestDataset.bind(this); // Added back if it was removed
        window.app.scheduleIngestion = (datasetId) => this.showError('Scheduling not yet implemented for ' + datasetId);

        // NEW: View Saved Databases button
        document.getElementById('viewSavedDbsBtn').addEventListener('click', () => {
            this.toggleSavedDatabasesSidebar();
        });

        // NEW: Close Saved Databases Sidebar
        document.getElementById('closeSavedDbsSidebar').addEventListener('click', () => {
            this.toggleSavedDatabasesSidebar(false);
        });

        // NEW: Global functions for sidebar database actions
        window.app.downloadDatabase = this.downloadDatabase.bind(this);
        window.app.previewDatabase = this.previewDatabase.bind(this);
        window.app.deleteDatabaseConfirm = this.deleteDatabaseConfirm.bind(this); // Ensure this is bound

        // Select All Data Sources checkbox
        document.getElementById('selectAllSources').addEventListener('change', (e) => {
            const isChecked = e.target.checked;
            document.querySelectorAll('.source-checkbox').forEach(checkbox => {
                checkbox.checked = isChecked;
            });
            // If there's a search query, re-run the search
            const currentQuery = document.getElementById('searchInput').value;
            if (currentQuery) {
                this.handleSearch(currentQuery);
            }
        });

        // Listen to individual source checkboxes to update 'Select All' state
        document.querySelectorAll('.source-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                const allCheckboxes = document.querySelectorAll('.source-checkbox');
                const allChecked = Array.from(allCheckboxes).every(cb => cb.checked);
                document.getElementById('selectAllSources').checked = allChecked;
                // If there's a search query, re-run the search
                const currentQuery = document.getElementById('searchInput').value;
                if (currentQuery) {
                    this.handleSearch(currentQuery);
                }
            });
        });

        // Mobile responsiveness listeners
        this.mobileMenuBtn.addEventListener('click', () => this.toggleMainSidebar());
        this.mobileOverlay.addEventListener('click', () => {
            this.toggleMainSidebar(false);
            this.toggleSavedDatabasesSidebar(false);
            this.toggleMainToolbar(false);
        });
        this.mobileToolbarToggle.addEventListener('click', () => this.toggleMainToolbar());
    }

    // NEW: Toggle Main Sidebar for mobile
    toggleMainSidebar(forceState) {
        const isOpen = this.mainSidebar.classList.contains('open');

        if (forceState === true || (!isOpen && forceState !== false)) {
            this.mainSidebar.classList.add('open');
            this.mobileOverlay.classList.add('open');
            // Ensure other sidebars are closed when this one opens on mobile
            this.toggleSavedDatabasesSidebar(false);
        } else {
            this.mainSidebar.classList.remove('open');
            this.mobileOverlay.classList.remove('open');
        }
    }

    // NEW: Toggle Main Toolbar for mobile
    toggleMainToolbar(forceState) {
        const isOpen = this.mainToolbar.classList.contains('open');
        const icon = this.mobileToolbarToggle.querySelector('i');

        if (forceState === true || (!isOpen && forceState !== false)) {
            this.mainToolbar.classList.add('open');
            icon.classList.remove('fa-chevron-down');
            icon.classList.add('fa-chevron-up');
        } else {
            this.mainToolbar.classList.remove('open');
            icon.classList.remove('fa-chevron-up');
            icon.classList.add('fa-chevron-down');
        }
    }

    async handleSearch(query) {
        if (query.length < 2) {
            this.clearSearchResults();
            return;
        }

        const sources = Array.from(document.querySelectorAll('.source-checkbox:checked'))
            .map(cb => cb.value);

        this.showLoading('Searching local mock datasets...');
        try {
            // Regular search uses local mock data
            const results = await this.discovery.searchDatasets(query, sources);
            this.hideLoading();
            this.displaySearchResults(results, false);
        } catch (error) {
            this.hideLoading();
            console.error('Search failed:', error);
            this.showError('Search failed. Please try again.');
        }
    }

    async handleAISearch() {
        const query = document.getElementById('searchInput').value;
        const sources = Array.from(document.querySelectorAll('.source-checkbox:checked'))
            .map(cb => cb.value);
        
        if (!query) {
            this.showError('Please enter a search query first for AI Smart Discovery.');
            return;
        }

        this.showLoading('AI is performing a robust external data discovery...');

        try {
            // AI-enhanced search generates external-like datasets
            const results = await this.aiProcessor.findExternalDatasetsAI(query, sources);
            
            this.hideLoading();
            this.displaySearchResults(results, true);
            this.showSuccessMessage('AI discovered ' + results.length + ' relevant external datasets!');
        } catch (error) {
            this.hideLoading();
            this.showError('AI search failed. Please try again.');
            console.error('AI search error:', error);
        }
    }

    async handleGrantDiscovery() {
        this.showLoading('AI is discovering relevant grants for your project...');

        try {
            // Build context from current dataset selection and search
            const context = {
                datasetType: this.currentDatasetContext?.format || 'environmental',
                focusAreas: this.currentDatasetContext?.tags || ['environmental remediation'],
                location: 'United States',
                keywords: document.getElementById('searchInput').value || 'geospatial environmental'
            };

            const grants = await this.aiProcessor.discoverRelevantGrants(context);
            this.hideLoading();
            this.displayGrantSuggestions(grants);
            this.showSuccessMessage(`Found ${grants.length} relevant funding opportunities!`);
        } catch (error) {
            this.hideLoading();
            this.showError('Failed to discover grants. Please try again.');
            console.error('Grant discovery error:', error);
        }
    }

    displayGrantSuggestions(grants) {
        const container = document.getElementById('grantSuggestions');
        
        if (grants.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4 text-gray-400">
                    <i class="fas fa-search text-2xl mb-2"></i>
                    <p class="text-xs">No grants found for current context</p>
                </div>
            `;
            return;
        }

        container.innerHTML = grants.map(grant => `
            <div class="grant-card p-3 bg-gray-700 rounded-lg">
                <div class="flex items-start justify-between mb-2">
                    <h4 class="text-sm font-medium text-white">${grant.title}</h4>
                    <span class="text-xs px-2 py-1 bg-emerald-600 rounded">${Math.round(grant.relevanceScore * 100)}%</span>
                </div>
                <div class="text-xs text-gray-300 mb-2">
                    <span class="font-medium">${grant.agency}</span> • ${grant.amount}
                </div>
                <p class="text-xs text-gray-300 mb-2">${grant.description}</p>
                <div class="text-xs text-gray-400 mb-2">
                    <i class="fas fa-calendar mr-1"></i>Deadline: ${grant.deadline}
                </div>
                <div class="text-xs text-blue-300 mb-3">${grant.matchReason}</div>
                <div class="flex space-x-2">
                    <button onclick="window.open('${grant.applicationUrl}', '_blank')" 
                            class="flex-1 px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded transition-colors text-xs">
                        <i class="fas fa-external-link-alt mr-1"></i>Apply
                    </button>
                    <button onclick="app.saveGrant('${btoa(JSON.stringify(grant))}')" 
                            class="flex-1 px-2 py-1 bg-emerald-600 hover:bg-emerald-700 rounded transition-colors text-xs">
                        <i class="fas fa-bookmark mr-1"></i>Save
                    </button>
                </div>
            </div>
        `).join('');
    }

    async saveGrant(encodedGrant) {
        try {
            const grant = JSON.parse(atob(encodedGrant));
            await this.aiProcessor.saveGrant(grant);
            this.showSuccessMessage(`Grant "${grant.title}" saved successfully!`);
            this.loadSavedGrants();
        } catch (error) {
            this.showError('Failed to save grant');
            console.error('Error saving grant:', error);
        }
    }

    async loadSavedGrants() {
        try {
            const grants = await this.aiProcessor.getSavedGrants();
            this.displaySavedGrants(grants);
        } catch (error) {
            console.error('Failed to load saved grants:', error);
        }
    }

    displaySavedGrants(grants) {
        const container = document.getElementById('savedGrants');
        const countElement = document.getElementById('savedGrantsCount');
        
        countElement.textContent = `${grants.length} grant${grants.length !== 1 ? 's' : ''}`;

        if (grants.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4 text-gray-400">
                    <i class="fas fa-piggy-bank text-2xl mb-2"></i>
                    <p class="text-xs">No saved grants yet</p>
                </div>
            `;
            return;
        }

        container.innerHTML = grants.map(grant => `
            <div class="p-2 bg-gray-700 rounded text-sm">
                <div class="font-medium truncate">${grant.title}</div>
                <div class="text-xs text-gray-400">${grant.agency} • ${grant.amount}</div>
                <div class="flex justify-between items-center mt-1">
                    <span class="text-xs text-gray-400">${new Date(grant.savedAt).toLocaleDateString()}</span>
                    <button onclick="window.open('${grant.applicationUrl}', '_blank')" 
                            class="text-xs text-blue-400 hover:text-blue-300">
                        <i class="fas fa-external-link-alt"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    configureModule(moduleName) {
        const moduleConfigs = {
            ingest: {
                title: 'Ingest Module Configuration',
                settings: [
                    { name: 'Max File Size', value: '500MB', type: 'text' },
                    { name: 'Supported Formats', value: 'GeoJSON,Shapefile,KML,GPKG', type: 'text' },
                    { name: 'Auto CRS Detection', value: true, type: 'checkbox' },
                    { name: 'Validation Level', value: 'strict', type: 'select', options: ['strict', 'moderate', 'permissive'] }
                ]
            },
            validate: {
                title: 'Validate Module Configuration', 
                settings: [
                    { name: 'Topology Checks', value: true, type: 'checkbox' },
                    { name: 'Geometry Repair', value: 'auto', type: 'select', options: ['auto', 'manual', 'skip'] },
                    { name: 'Coordinate Bounds', value: 'global', type: 'select', options: ['global', 'regional', 'custom'] },
                    { name: 'Attribute Validation', value: true, type: 'checkbox' }
                ]
            },
            transform: {
                title: 'Transform Module Configuration',
                settings: [
                    { name: 'Default Target CRS', value: 'EPSG:4326', type: 'text' },
                    { name: 'Datum Transformation', value: 'NAD83_to_WGS84', type: 'select', options: ['NAD83_to_WGS84', 'NAD27_to_WGS84', 'auto'] },
                    { name: 'Simplification Tolerance', value: '0.001', type: 'text' },
                    { name: 'Preserve Topology', value: true, type: 'checkbox' }
                ]
            },
            store: {
                title: 'Store Module Configuration',
                settings: [
                    { name: 'Database Type', value: 'PostGIS', type: 'select', options: ['PostGIS', 'SpatiaLite', 'MongoDB'] },
                    { name: 'Spatial Index', value: 'GiST', type: 'select', options: ['GiST', 'SP-GiST', 'BRIN'] },
                    { name: 'Vector Tiles', value: true, type: 'checkbox' },
                    { name: 'Metadata Catalog', value: true, type: 'checkbox' }
                ]
            },
            serve: {
                title: 'Serve Module Configuration',
                settings: [
                    { name: 'API Standards', value: 'OGC_API_Features,WFS,WMS', type: 'text' },
                    { name: 'Max Features Per Request', value: '10000', type: 'text' },
                    { name: 'Tile Format', value: 'MVT', type: 'select', options: ['MVT', 'PNG', 'JPEG'] },
                    { name: 'Cache TTL (seconds)', value: '3600', type: 'text' }
                ]
            }
        };

        const config = moduleConfigs[moduleName];
        if (!config) return;

        this.showModuleConfigModal(config, moduleName);
    }

    showModuleConfigModal(config, moduleName) {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center';
        modal.innerHTML = `
            <div class="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-lg font-medium">${config.title}</h3>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-300">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="space-y-4">
                    ${config.settings.map((setting, index) => `
                        <div>
                            <label class="block text-sm font-medium mb-1">${setting.name}</label>
                            ${setting.type === 'text' ? 
                                `<input type="text" value="${setting.value}" class="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:ring-2 focus:ring-blue-500">` :
                            setting.type === 'checkbox' ?
                                `<input type="checkbox" ${setting.value ? 'checked' : ''} class="rounded">` :
                            setting.type === 'select' ?
                                `<select class="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:ring-2 focus:ring-blue-500">
                                    ${setting.options.map(opt => `<option value="${opt}" ${opt === setting.value ? 'selected' : ''}>${opt}</option>`).join('')}
                                </select>` : ''
                            }
                        </div>
                    `).join('')}
                </div>

                <div class="flex space-x-3 mt-6">
                    <button onclick="this.closest('.fixed').remove()" 
                            class="flex-1 px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors">
                        Cancel
                    </button>
                    <button onclick="app.saveModuleConfig('${moduleName}'); this.closest('.fixed').remove();" 
                            class="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded transition-colors">
                        Save Configuration
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
    }

    saveModuleConfig(moduleName) {
        this.showSuccessMessage(`${moduleName} module configuration saved!`);
    }

    viewModuleLogs(moduleName) {
        const sampleLogs = [
            `${new Date().toLocaleTimeString()}: ${moduleName} module started`,
            `${new Date().toLocaleTimeString()}: Processing configuration update`,
            `${new Date().toLocaleTimeString()}: Connection to data source established`,
            `${new Date().toLocaleTimeString()}: Module ready for processing`,
        ];

        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center';
        modal.innerHTML = `
            <div class="bg-gray-800 rounded-lg p-6 max-w-2xl w-full mx-4 max-h-96 overflow-hidden">
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-lg font-medium">${moduleName.toUpperCase()} Module Logs</h3>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-300">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="bg-gray-900 rounded p-4 font-mono text-sm max-h-64 overflow-y-auto">
                    ${sampleLogs.map(log => `<div class="mb-1 text-green-400">${log}</div>`).join('')}
                </div>
                <div class="mt-4 text-right">
                    <button onclick="this.closest('.fixed').remove()" 
                            class="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors">
                        Close
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
    }

    async previewDataset(datasetId) {
        try {
            this.showLoading('Loading dataset preview...');
            const dataset = this.findDatasetById(datasetId);
            if (!dataset) {
                throw new Error('Dataset not found for preview.');
            }
            // Fetch a *mock* preview data from discovery, passing the full dataset
            const previewData = await this.discovery.getDatasetPreview(dataset);
            
            // Fly to dataset location on map if bounds available
            if (dataset && dataset.bounds && dataset.bounds.length === 4) {
                const centerLng = (dataset.bounds[0] + dataset.bounds[2]) / 2;
                const centerLat = (dataset.bounds[1] + dataset.bounds[3]) / 2;
                this.mapManager.flyToLocation([centerLng, centerLat], 10);
            } else if (dataset && dataset.centroid && dataset.centroid.length === 2) { // Check for centroid as alternative
                this.mapManager.flyToLocation(dataset.centroid, 10);
            } else {
                console.warn("Dataset has no valid bounds or centroid for map flyTo:", dataset);
                this.showError("Cannot fly to dataset location: Missing geographic information.");
            }
            
            this.hideLoading();
            this.showPreview(previewData, dataset); // Pass both previewData and original dataset
        } catch (error) {
            this.hideLoading();
            this.showError('Failed to load preview: ' + error.message); // More specific error message
            console.error('Preview dataset error:', error);
        }
    }

    showPreview(data, dataset) { // Accept the original dataset object as well
        const preview = document.getElementById('dataPreview');
        const content = document.getElementById('previewContent');

        const dataUrl = dataset ? (dataset.downloadUrl || dataset.apiEndpoint || 'N/A') : 'N/A';

        content.innerHTML = `
            <div class="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <h5 class="text-sm font-medium mb-1">Records</h5>
                    <p class="text-lg font-bold text-blue-400">${data.recordCount.toLocaleString()}</p>
                </div>
                <div>
                    <h5 class="text-sm font-medium mb-1">Format</h5>
                    <p class="text-sm text-gray-300">${data.format}</p>
                </div>
                <div>
                    <h5 class="text-sm font-medium mb-1">CRS</h5>
                    <p class="text-sm text-gray-300">${data.crs}</p>
                </div>
                <div>
                    <h5 class="text-sm font-medium mb-1">Last Updated</h5>
                    <p class="text-sm text-gray-300">${data.lastUpdated}</p>
                </div>
            </div>
            <div class="mb-4">
                <h5 class="text-sm font-medium mb-2">Data Source URL</h5>
                <div class="bg-gray-900 rounded p-3 text-xs font-mono break-all">
                    ${dataUrl}
                </div>
            </div>
            <div class="mb-4">
                <h5 class="text-sm font-medium mb-2">Sample Features</h5>
                <div class="bg-gray-900 rounded p-3 text-xs font-mono max-h-32 overflow-y-auto">
                    ${JSON.stringify(data.sample, null, 2)}
                </div>
            </div>
            <div class="flex space-x-2">
                <button onclick="app.ingestDataset('${dataset.id}')" 
                        class="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-sm transition-colors">
                    <i class="fas fa-download mr-1"></i>Ingest Dataset
                </button>
                <button onclick="app.scheduleIngestion('${dataset.id}')" 
                        class="px-3 py-2 bg-gray-600 hover:bg-gray-700 rounded text-sm transition-colors">
                    <i class="fas fa-clock mr-1"></i>Schedule
                </button>
            </div>
        `;

        preview.classList.remove('hidden');
    }

    hidePreview() {
        document.getElementById('dataPreview').classList.add('hidden');
    }

    async ingestDataset(datasetId) {
        try {
            this.showLoading('Starting dataset ingestion...');
            const job = await this.jobManager.startIngestionJob(datasetId);
            this.hideLoading();
            this.hidePreview();
            this.showSuccessMessage(`Ingestion job ${job.id} started successfully!`);
            this.switchTab('jobs');
        } catch (error) {
            this.hideLoading();
            this.showError('Failed to start ingestion job');
            console.error('Ingestion error:', error);
        }
    }

    displaySearchResults(results, isAISearch = false) {
        this.currentSearchResults = results; // Store results for later lookup
        const container = document.getElementById('searchResults');
        const countElement = document.getElementById('resultCount');
        
        countElement.textContent = `${results.length} datasets`;
        container.innerHTML = ''; // Clear previous results

        if (results.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4 text-gray-400">
                    <i class="fas fa-database text-2xl mb-2"></i>
                    <p class="text-xs">No datasets found</p>
                </div>
            `;
        } else {
            container.innerHTML = results.map(dataset => `
                <div class="dataset-card p-3 bg-gray-700 rounded-lg flex items-center justify-between" data-dataset-id="${dataset.id}">
                    <div>
                        <h4 class="text-sm font-medium text-white">${dataset.title}
                            ${isAISearch ? '<span class="ml-2 px-2 py-0.5 bg-blue-600 text-xs rounded-full">AI Powered</span>' : ''}
                        </h4>
                        <p class="text-xs text-gray-300 truncate w-48">${dataset.description.substring(0, 100)}...</p>
                        <div class="flex items-center space-x-2 mt-1 text-xs text-gray-400">
                            <span><i class="fas fa-globe mr-1"></i>${dataset.source}</span>
                            <span><i class="fas fa-file mr-1"></i>${dataset.format}</span>
                            <span class="px-1 py-0.5 rounded text-xs bg-${dataset.quality === 'high' ? 'green' : dataset.quality === 'medium' ? 'yellow' : 'red'}-600">
                                ${dataset.quality}
                            </span>
                        </div>
                    </div>
                    <div class="flex space-x-2">
                        <button onclick="app.previewDataset('${dataset.id}')" class="text-blue-400 hover:text-blue-300 text-sm">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button onclick="app.showAddToDatabaseModal('${dataset.id}')" class="text-green-400 hover:text-green-300 text-sm">
                            <i class="fas fa-plus"></i>
                        </button>
                    </div>
                </div>
            `).join('');
        }
        
        // Update map markers
        this.mapManager.displaySearchResults(results);
    }

    clearSearchResults() {
        document.getElementById('searchResults').innerHTML = '';
        document.getElementById('resultCount').textContent = '0 datasets';
        this.currentSearchResults = [];
        this.mapManager.clearSearchResults();
    }

    async refreshData() {
        this.showLoading('Refreshing data sources...');
        
        try {
            await Promise.all([
                this.discovery.refresh(),
                this.jobManager.refresh(),
                this.updateStatus()
            ]);
            
            this.hideLoading();
            this.showSuccessMessage('Data refreshed successfully!');
        } catch (error) {
            this.hideLoading();
            this.showError('Failed to refresh data');
            console.error('Refresh data error:', error);
        }
    }

    async exportData() {
        const activeJobs = this.jobManager.getActiveJobs();
        const completedJobs = this.jobManager.getCompletedJobs();
        
        const exportData = {
            timestamp: new Date().toISOString(),
            activeJobs,
            completedJobs,
            totalDatasets: document.getElementById('totalDatasets').textContent
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], 
            { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `geohunter-export-${Date.now()}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
        this.showSuccessMessage('Data exported successfully!');
    }

    startDataSync() {
        // Simulate real-time updates
        setInterval(() => {
            this.updateStatus();
            this.jobManager.updateJobStatuses();
            this.loadUserDatabases(); // Periodically refresh user databases
        }, 5000);
    }

    updateStatus() {
        // Update connection count
        const connections = Math.floor(Math.random() * 5) + 10;
        document.getElementById('activeConnections').textContent = connections;
        
        // Update last update time
        document.getElementById('lastUpdate').textContent = 'Just now';
        
        // Update dataset count
        const datasets = Math.floor(Math.random() * 100) + 1200;
        document.getElementById('totalDatasets').textContent = datasets.toLocaleString();
    }

    loadMockData() {
        // Load mock datasets for demonstration
        this.discovery.loadMockDatasets();
        this.jobManager.loadMockJobs();
    }

    showLoading(message) {
        document.getElementById('loadingStatus').textContent = message;
        document.getElementById('loadingOverlay').classList.remove('hidden');
        this.isLoading = true;
        
        // Simulate progress
        let progress = 0;
        const progressBar = document.getElementById('progressBar');
        const interval = setInterval(() => {
            progress += Math.random() * 20;
            if (progress >= 100) {
                progress = 100;
                clearInterval(interval);
            }
            progressBar.style.width = progress + '%';
        }, 500);
    }

    hideLoading() {
        document.getElementById('loadingOverlay').classList.add('hidden');
        document.getElementById('progressBar').style.width = '0%';
        this.isLoading = false;
    }

    showSuccessMessage(message) {
        // Simple success notification - in a real app you'd use a proper notification system
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg z-50';
        notification.innerHTML = `<i class="fas fa-check mr-2"></i>${message}`;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    showError(message) {
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-red-600 text-white px-4 py-2 rounded-lg shadow-lg z-50';
        notification.innerHTML = `<i class="fas fa-exclamation-triangle mr-2"></i>${message}`;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 5000);
    }

    async showAddToDatabaseModal(datasetId) {
        const dataset = this.findDatasetById(datasetId);
        if (!dataset) {
            this.showError('Dataset not found');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center';
        modal.innerHTML = `
            <div class="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-lg font-medium">Add Dataset to Database</h3>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-300">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="mb-4 p-3 bg-gray-700 rounded">
                    <h4 class="font-medium text-sm mb-1">${dataset.title}</h4>
                    <p class="text-xs text-gray-300">${dataset.description.substring(0, 150)}...</p>
                    <div class="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                        <span>Source: ${dataset.source}</span>
                        <span>Format: ${dataset.format}</span>
                    </div>
                </div>

                <div class="mb-4">
                    <label class="block text-sm font-medium mb-2">Database Name</label>
                    <input type="text" id="databaseName" placeholder="Enter database name..." 
                           class="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded focus:ring-2 focus:ring-blue-500">
                    <p class="text-xs text-gray-400 mt-1">Choose a descriptive name for your database</p>
                </div>

                <div class="mb-6">
                    <label class="flex items-center space-x-2">
                        <input type="checkbox" id="makePublic" class="rounded">
                        <span class="text-sm">Make database publicly discoverable</span>
                    </label>
                </div>

                <div class="flex space-x-3">
                    <button onclick="this.closest('.fixed').remove()" 
                            class="flex-1 px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors">
                        Cancel
                    </button>
                    <button onclick="app.addDatasetToDatabase('${dataset.id}', this)" 
                            class="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 rounded transition-colors">
                        <i class="fas fa-plus mr-2"></i>Add to Database
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        
        // Focus on the input
        setTimeout(() => {
            document.getElementById('databaseName').focus();
        }, 100);
    }

    async addDatasetToDatabase(datasetId, buttonElement) {
        const dataset = this.findDatasetById(datasetId);
        const databaseName = document.getElementById('databaseName').value.trim();
        const makePublic = document.getElementById('makePublic').checked;

        if (!databaseName) {
            this.showError('Please enter a database name');
            return;
        }

        try {
            // Show loading state
            buttonElement.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Adding...';
            buttonElement.disabled = true;

            // Add to database using the discovery module
            const databaseRecord = await this.discovery.addToDatabase(dataset, databaseName, {
                makePublic: makePublic
            });

            // Close modal
            buttonElement.closest('.fixed').remove();

            // Show success message
            this.showSuccessMessage(`Dataset "${dataset.title}" successfully added to database "${databaseName}"!`);

            // Switch to a databases view if we have one, or show the result
            this.showDatabaseAddedResult(databaseRecord);
            this.loadUserDatabases(); // Refresh the list of user databases

        } catch (error) {
            console.error('Failed to add to database:', error);
            this.showError('Failed to add dataset to database. Please try again.');
            
            // Reset button state
            buttonElement.innerHTML = '<i class="fas fa-plus mr-2"></i>Add to Database';
            buttonElement.disabled = false;
        }
    }

    // Modified to update both left and right sidebars
    async loadUserDatabases() {
        const databases = this.room.collection('geospatial_database').getList();
        const leftSidebarContainer = document.getElementById('userDatabases');
        const rightSidebarContainer = document.getElementById('savedDbsList');

        // Update left sidebar (Discovery Panel)
        if (databases.length === 0) {
            leftSidebarContainer.innerHTML = `
                <div class="text-center py-4 text-gray-400">
                    <i class="fas fa-database text-2xl mb-2"></i>
                    <p class="text-xs">No databases yet</p>
                    <p class="text-xs">Search and add datasets to create databases</p>
                </div>
            `;
        } else {
            leftSidebarContainer.innerHTML = databases.map(db => `
                <div class="p-2 bg-gray-700 rounded text-sm flex items-center justify-between">
                    <div>
                        <div class="font-medium truncate">${db.name}</div>
                        <div class="text-xs text-gray-400">${db.metadata.recordCount.toLocaleString()} records</div>
                    </div>
                    <div class="flex space-x-2">
                        <button onclick="app.viewDatabase('${db.id}')" class="text-blue-400 hover:text-blue-300 text-sm">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button onclick="app.deleteDatabaseConfirm('${db.id}', '${db.name}')" class="text-red-400 hover:text-red-300 text-sm">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `).join('');
        }

        // Update new right pop-out sidebar
        this.displaySavedDatabases(databases);
    }

    // NEW: Function to toggle the right pop-out sidebar visibility
    toggleSavedDatabasesSidebar(forceState) {
        const isOpen = this.savedDatabasesSidebar.classList.contains('open');

        if (window.innerWidth < 1024) { // Mobile
            if (forceState === true || (!isOpen && forceState !== false)) {
                this.savedDatabasesSidebar.classList.add('open');
                this.mobileOverlay.classList.add('open');
                // Ensure main sidebar is closed when this one opens on mobile
                this.toggleMainSidebar(false);
            } else {
                this.savedDatabasesSidebar.classList.remove('open');
                this.mobileOverlay.classList.remove('open');
            }
        } else { // Desktop
            if (forceState === true || (!isOpen && forceState !== false)) {
                this.savedDatabasesSidebar.classList.add('open');
            } else {
                this.savedDatabasesSidebar.classList.remove('open');
            }
        }
    }

    // NEW: Function to display databases in the pop-out sidebar
    displaySavedDatabases(databases) {
        const container = document.getElementById('savedDbsList');
        if (!container) return; // Ensure element exists

        if (databases.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8 text-gray-400">
                    <i class="fas fa-database text-3xl mb-2"></i>
                    <p class="text-sm">No databases saved yet.</p>
                    <p class="text-xs">Add datasets to create your own.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = databases.map(db => `
            <div class="p-3 bg-gray-700 rounded-lg shadow-sm">
                <div class="flex justify-between items-center mb-2">
                    <h5 class="font-medium text-white truncate">${db.name}</h5>
                    <span class="text-xs text-gray-400">${db.metadata.recordCount.toLocaleString()} records</span>
                </div>
                <p class="text-xs text-gray-400 mb-3">${db.sourceDataset.title}</p>
                <div class="flex space-x-2">
                    <button onclick="app.previewDatabase('${db.id}')" 
                            class="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-sm transition-colors">
                        <i class="fas fa-eye mr-1"></i>Preview
                    </button>
                    <button onclick="app.downloadDatabase('${db.id}')" 
                            class="flex-1 px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded text-sm transition-colors">
                        <i class="fas fa-download mr-1"></i>Download
                    </button>
                </div>
            </div>
        `).join('');
    }

    async downloadDatabase(databaseId) {
        try {
            this.showLoading('Preparing database for download...');
            const databases = this.room.collection('geospatial_database').getList();
            const db = databases.find(d => d.id === databaseId);

            if (!db) {
                throw new Error('Database not found for download.');
            }

            const filename = `${db.name.replace(/\s+/g, '_')}_${databaseId}.geojson`;
            const blob = new Blob([JSON.stringify(db.data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            this.hideLoading();
            this.showSuccessMessage(`Database "${db.name}" downloaded as ${filename}`);

        } catch (error) {
            this.hideLoading();
            this.showError('Failed to download database: ' + error.message);
            console.error('Download database error:', error);
        }
    }

    async previewDatabase(databaseId) {
        try {
            this.showLoading('Loading dataset viewer...');
            const databases = this.room.collection('geospatial_database').getList();
            const db = databases.find(d => d.id === databaseId);

            if (!db) {
                throw new Error('Database not found for preview.');
            }
            
            this.hideLoading();
            this.showSimulatedDatasetViewer(db);
        } catch (error) {
            this.hideLoading();
            this.showError('Failed to preview database: ' + error.message);
            console.error('Preview database error:', error);
        }
    }

    // NEW: Function to display a simulated dataset viewer modal
    showSimulatedDatasetViewer(database) {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center';
        modal.innerHTML = `
            <div class="bg-gray-800 rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-lg font-medium">Simulated Dataset Viewer: ${database.name}</h3>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-300">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                
                <div class="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <!-- Left: Metadata and Summary -->
                    <div class="flex flex-col bg-gray-900 rounded p-4 overflow-y-auto">
                        <h4 class="font-medium text-white mb-3">Database Overview</h4>
                        <div class="grid grid-cols-2 gap-2 text-sm mb-4">
                            <div><span class="text-gray-400">Records:</span> <span class="text-white">${database.metadata.recordCount.toLocaleString()}</span></div>
                            <div><span class="text-gray-400">Format:</span> <span class="text-white">${database.metadata.format}</span></div>
                            <div><span class="text-gray-400">CRS:</span> <span class="text-white">${database.metadata.crs}</span></div>
                            <div><span class="text-gray-400">Imported:</span> <span class="text-white">${new Date(database.metadata.importedAt).toLocaleDateString()}</span></div>
                        </div>
                        <h4 class="font-medium text-white mb-2">Original Source</h4>
                        <p class="text-xs text-gray-400 mb-2">${database.sourceDataset.title}</p>
                        <a href="${database.metadata.originalUrl}" target="_blank" class="text-blue-400 hover:underline text-xs mb-4 break-all">
                            <i class="fas fa-external-link-alt mr-1"></i>${database.metadata.originalUrl}
                        </a>

                        <h4 class="font-medium text-white mb-2">Description</h4>
                        <p class="text-xs text-gray-300 mb-4">${database.description}</p>

                        <h4 class="font-medium text-white mb-2">Tags</h4>
                        <div class="flex flex-wrap gap-1 mb-4">
                            ${database.tags.map(tag => `<span class="px-2 py-1 bg-blue-600 text-xs rounded">${tag}</span>`).join('')}
                        </div>
                    </div>

                    <!-- Right: Data Preview (JSON) -->
                    <div class="flex flex-col bg-gray-900 rounded p-4 overflow-y-auto">
                        <h4 class="font-medium text-white mb-3">Raw Data (GeoJSON)</h4>
                        <pre class="whitespace-pre-wrap text-xs font-mono text-green-300">${JSON.stringify(database.data, null, 2).substring(0, 5000)}...</pre>
                        <p class="text-xs text-gray-500 mt-2">(Truncated for display. Download for full data.)</p>
                    </div>
                </div>

                <div class="mt-6 text-right">
                    <button onclick="this.closest('.fixed').remove()" 
                            class="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors mr-2">
                        Close
                    </button>
                    <button onclick="app.downloadDatabase('${database.id}');" 
                            class="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded transition-colors">
                        <i class="fas fa-download mr-1"></i>Download Full Data
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    async deleteDatabaseConfirm(databaseId, databaseName) {
        if (confirm(`Are you sure you want to delete database "${databaseName}"? This action cannot be undone.`)) {
            try {
                await this.discovery.deleteDatabase(databaseId);
                this.showSuccessMessage(`Database "${databaseName}" deleted.`);
                this.loadUserDatabases();
            } catch (error) {
                this.showError(`Failed to delete database "${databaseName}".`);
                console.error('Delete database error:', error);
            }
        }
    }

    showDatabaseAddedResult(databaseRecord) {
        // Create a notification with database details
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-600 text-white p-4 rounded-lg shadow-lg z-50 max-w-sm';
        notification.innerHTML = `
            <div class="flex items-start justify-between">
                <div>
                    <h4 class="font-semibold mb-1">Database Created!</h4>
                    <p class="text-sm mb-2">${databaseRecord.name}</p>
                    <p class="text-xs opacity-90">${databaseRecord.metadata.recordCount} records imported</p>
                    <p class="text-xs text-gray-200 mt-2">
                        <span class="font-bold">Database URL:</span> 
                        <a href="${window.baseUrl}?recordType=geospatial_database&recordId=${databaseRecord.id}" target="_blank" 
                           class="underline hover:no-underline text-blue-100 break-all">
                            ${window.baseUrl}?recordType=geospatial_database&recordId=${databaseRecord.id}
                        </a>
                    </p>
                </div>
                <button onclick="this.closest('.fixed').remove()" class="text-white/80 hover:text-white ml-4">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="mt-3 pt-3 border-t border-green-500/30">
                <button onclick="app.viewDatabase('${databaseRecord.id}'); this.closest('.fixed').remove();" 
                        class="text-sm underline hover:no-underline">
                    View Database
                </button>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // Auto-remove after 8 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 8000);
    }

    findDatasetById(datasetId) {
        // First, look through current search results
        const foundInCurrent = this.currentSearchResults.find(d => d.id === datasetId);
        if (foundInCurrent) {
            return foundInCurrent;
        }

        // If not found in current results, look in discovery module's mock datasets
        const mockDataset = this.discovery.mockDatasets.find(d => d.id === datasetId);
        if (mockDataset) {
            return mockDataset;
        }

        return null;
    }

    async viewDatabase(databaseId) {
        try {
            this.showLoading('Loading database details...');
            // In a real implementation, you would fetch the full database record
            const databases = this.room.collection('geospatial_database').getList();
            const db = databases.find(d => d.id === databaseId);

            if (db) {
                this.hideLoading();
                const modal = document.createElement('div');
                modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center';
                modal.innerHTML = `
                    <div class="bg-gray-800 rounded-lg p-6 max-w-2xl w-full mx-4 max-h-96 overflow-hidden">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-medium">Database Details: ${db.name}</h3>
                            <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-300">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <div class="bg-gray-900 rounded p-4 font-mono text-sm max-h-64 overflow-y-auto">
                            <p class="mb-2"><span class="font-bold">Source Dataset:</span> ${db.sourceDataset.title}</p>
                            <p class="mb-2"><span class="font-bold">Records:</span> ${db.metadata.recordCount.toLocaleString()}</p>
                            <p class="mb-2"><span class="font-bold">Format:</span> ${db.metadata.format}</p>
                            <p class="mb-2"><span class="font-bold">Imported At:</span> ${new Date(db.metadata.importedAt).toLocaleString()}</p>
                            <p class="mb-2"><span class="font-bold">Original URL:</span> <a href="${db.metadata.originalUrl}" target="_blank" class="text-blue-400 hover:underline break-all">${db.metadata.originalUrl}</a></p>
                            <p class="mt-4"><span class="font-bold">Full Data (truncated):</span></p>
                            <pre class="whitespace-pre-wrap text-xs">${JSON.stringify(db.data, null, 2).substring(0, 1000)}...</pre>
                        </div>
                        <div class="mt-4 text-right">
                            <button onclick="this.closest('.fixed').remove()" 
                                    class="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors">
                                Close
                            </button>
                        </div>
                    </div>
                `;
                document.body.appendChild(modal);
            } else {
                this.hideLoading();
                this.showError('Database not found.');
            }
            
        } catch (error) {
            this.hideLoading();
            this.showError('Failed to view database');
            console.error('View database error:', error);
        }
    }
}

// Initialize the application
window.app = new GeoHunterApp();