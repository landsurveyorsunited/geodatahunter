// AI Processing Module with Environmental Specialization
export class AIProcessor {
    constructor() {
        this.isProcessing = false;
        this.models = {
            fieldMapping: 'field-mapper-v1',
            findExternalDatasetsAI: 'geo-search-external-v3', // Renamed for clarity
            qualityCheck: 'data-quality-v1',
            grantFinder: 'grant-finder-v1'
        };
        // Initialize WebsimSocket for real-time updates
        this.room = new WebsimSocket();
        
        // Specialized knowledge domains
        this.knowledgeDomains = {
            superfund: "EPA Superfund sites and contaminated land remediation (CERCLA, NPL, RI/FS, ROD)",
            brownfields: "Brownfield redevelopment and environmental assessment (Phase I/II ESA, ASTM E1527, CERCLA BFPP)",
            opportunityZones: "Federal opportunity zone program and tax incentives (IRS-designated communities, QOFs)",
            landSurvey: "PLSS, cadastral surveys, property boundaries, geodetic networks (GPS control points, survey monuments)",
            miningClaims: "BLM mining claims, mineral rights, extraction permits (unpatented/patented claims, mining law)",
            sustainability: "Environmental sustainability metrics and green infrastructure (LEED, carbon footprint, renewable energy)",
            remediation: "Environmental remediation technologies and processes (in-situ/ex-situ, bioremediation, pump-and-treat)",
            mineralResources: "Geological surveys, mineral deposits, and resource extraction data (MRDS, USGS minerals programs)",
            globalDevelopment: "United Nations sustainable development goals (SDGs), demographic, economic, and environmental indicators from global bodies."
        };
    }

    async findExternalDatasetsAI(query, sources = ['arcgis', 'osm', 'ckan', 'wfs', 'epa', 'blm', 'usgs', 'mrds', 'unitednations']) {
        this.isProcessing = true;
        
        try {
            // Enhanced AI with specialized environmental knowledge to *directly generate plausible external datasets*
            const systemPrompt = `You are an advanced geospatial data discovery assistant with deep expertise in:

SPECIALIZED KNOWLEDGE DOMAINS:
${Object.entries(this.knowledgeDomains).map(([key, value]) => `- ${key.charAt(0).toUpperCase() + key.slice(1)}: ${value}`).join('\n')}

Based on the search query and selected sources, generate a list of highly realistic geospatial datasets that would likely exist on actual external data portals (e.g., EPA, BLM, USGS, ArcGIS Hub, CKAN instances, WFS services, United Nations, MRDS).
Each dataset should include a plausible external 'downloadUrl' or 'apiEndpoint' and a realistic 'bounds' (minLng, minLat, maxLng, maxLat) that makes sense for the dataset's description.

Return JSON with discovered datasets, adhering strictly to the provided schema. Generate between 3 and 7 datasets.
{
  "datasets": [
    {
      "id": "unique_dataset_identifier_string",
      "title": "Descriptive title of the dataset", 
      "description": "Detailed description of the dataset, mentioning key features and relevance to the query, and specific environmental context.",
      "source": "arcgis|wfs|osm|ckan|epa|blm|usgs|census|noaa|doe|mrds|unitednations",
      "format": "GeoJSON|Shapefile|KML|GeoPackage|CSV|TIFF|COG",
      "quality": "high|medium|low",
      "tags": ["tag1", "tag2", "environmental", "geospatial"],
      "bounds": [minLng, minLat, maxLng, maxLat],
      "downloadUrl": "https://example.com/realistic/download/url.geojson",
      "apiEndpoint": "https://api.example.com/services/FeatureServer/0",
      "recordCount": 1234,
      "lastUpdated": "YYYY-MM-DD",
      "license": "Public Domain|CC BY 4.0|ODbL|Proprietary"
    }
  ]
}`;
            
            const userPrompt = `Find geospatial datasets for query: "${query}" from sources: ${sources.join(', ')}. Ensure variety and high relevance.`;

            const completion = await websim.chat.completions.create({
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt }
                ],
                json: true,
                max_tokens: 2000 // Increase max tokens for potentially longer JSON output
            });

            const result = JSON.parse(completion.content);
            
            this.isProcessing = false;
            return result.datasets || [];
            
        } catch (error) {
            console.error('AI external dataset discovery failed:', error);
            this.isProcessing = false;
            // Fallback to a hardcoded generic set of AI-like results if LLM fails
            return this.getFallbackAIDatasets(query, sources);
        }
    }

    getFallbackAIDatasets(query, sources) {
        // A simpler, hardcoded set of plausible datasets for fallback
        const fallback = [];
        const queryLower = query.toLowerCase();

        if (queryLower.includes('superfund')) {
            fallback.push({
                id: 'ai-epa-sf1',
                title: 'EPA Superfund National Priority List Sites - US',
                description: 'Geospatial locations and details for all National Priority List (NPL) Superfund sites across the United States, including hazardous waste status and cleanup phases.',
                source: 'epa',
                format: 'GeoJSON',
                quality: 'high',
                tags: ['superfund', 'npl', 'epa', 'hazardous waste', 'remediation'],
                bounds: [-125.0, 25.0, -65.0, 50.0],
                downloadUrl: 'https://opendata.epa.gov/data/NPL_Sites.geojson',
                apiEndpoint: 'https://services.epa.gov/arcgis/rest/services/Superfund/FeatureServer/0',
                recordCount: 1330,
                lastUpdated: '2024-03-01',
                license: 'Public Domain'
            });
        }
        if (queryLower.includes('brownfield')) {
            fallback.push({
                id: 'ai-epa-bf1',
                title: 'EPA Brownfields Program Inventory - National',
                description: 'Inventory of sites designated for brownfield assessment and cleanup funding, with project status and environmental assessment reports.',
                source: 'epa',
                format: 'CSV',
                quality: 'medium',
                tags: ['brownfields', 'redevelopment', 'environmental assessment', 'epa'],
                bounds: [-100.0, 30.0, -70.0, 45.0],
                downloadUrl: 'https://opendata.epa.gov/data/Brownfields_Inventory.csv',
                apiEndpoint: 'https://api.epa.gov/brownfields/v1',
                recordCount: 25000,
                lastUpdated: '2023-11-15',
                license: 'Public Domain'
            });
        }
        if (queryLower.includes('land survey') || queryLower.includes('plss')) {
            fallback.push({
                id: 'ai-blm-plss',
                title: 'BLM Public Land Survey System (PLSS) - Western US',
                description: 'Detailed cadastral data representing townships, ranges, and sections of the Public Land Survey System for the western United States.',
                source: 'blm',
                format: 'Shapefile',
                quality: 'high',
                tags: ['plss', 'land survey', 'blm', 'cadastral', 'boundaries'],
                bounds: [-125.0, 30.0, -100.0, 50.0],
                downloadUrl: 'https://data.blm.gov/datasets/plss/plss_western_us.zip',
                apiEndpoint: 'https://gis.blm.gov/arcgis/rest/services/Cadastral/MapServer',
                recordCount: 150000,
                lastUpdated: '2023-12-01',
                license: 'Public Domain'
            });
        }
        if (queryLower.includes('mining claim')) {
            fallback.push({
                id: 'ai-blm-mining',
                title: 'BLM Active Mining Claims - Nevada',
                description: 'Geospatial data for active mining claims registered with the Bureau of Land Management in the state of Nevada, including claim types and ownership.',
                source: 'blm',
                format: 'GeoJSON',
                quality: 'medium',
                tags: ['mining', 'claims', 'blm', 'nevada', 'minerals'],
                bounds: [-120.0, 35.0, -114.0, 42.0],
                downloadUrl: 'https://data.blm.gov/datasets/mining/nv_claims.geojson',
                apiEndpoint: 'https://gis.blm.gov/arcgis/rest/services/MiningClaims/FeatureServer/0',
                recordCount: 80000,
                lastUpdated: '2024-01-25',
                license: 'Public Domain'
            });
        }
        if (queryLower.includes('opportunity zone')) {
            fallback.push({
                id: 'ai-treasury-oz',
                title: 'US Opportunity Zones - IRS Designated Tracts',
                description: 'Geographic boundaries of Qualified Opportunity Zones as designated by the IRS, with links to census demographic data.',
                source: 'treasury',
                format: 'GeoJSON',
                quality: 'high',
                tags: ['opportunity zones', 'economic development', 'investment', 'census'],
                bounds: [-130.0, 20.0, -60.0, 55.0],
                downloadUrl: 'https://www.cdfifund.gov/opportunity-zones/data/ozones.geojson',
                apiEndpoint: 'https://api.treasury.gov/opportunityzones/v1',
                recordCount: 8764,
                lastUpdated: '2022-09-01',
                license: 'Public Domain'
            });
        }
        if (queryLower.includes('mineral resources') || queryLower.includes('mrds')) {
            fallback.push({
                id: 'ai-usgs-mrds',
                title: 'USGS MRDS - Global Mineral Resource Occurrences',
                description: 'The Mineral Resources Data System (MRDS) contains location and other information on mineral resources around the world.',
                source: 'mrds',
                format: 'CSV',
                quality: 'high',
                tags: ['minerals', 'resources', 'mining', 'geology', 'usgs'],
                bounds: [-180.0, -90.0, 180.0, 90.0],
                downloadUrl: 'https://mrds.usgs.gov/mrds.csv',
                apiEndpoint: 'https://mrds.usgs.gov/api/v1',
                recordCount: 200000,
                lastUpdated: '2023-10-01',
                license: 'Public Domain'
            });
        }
        if (queryLower.includes('united nations') || queryLower.includes('sdg')) {
            fallback.push({
                id: 'ai-un-sdg',
                title: 'UN Sustainable Development Goals (SDG) Indicators',
                description: 'Geospatial indicators related to the UN Sustainable Development Goals, including poverty, health, and environmental metrics.',
                source: 'unitednations',
                format: 'GeoJSON',
                quality: 'medium',
                tags: ['sdg', 'sustainability', 'global', 'development', 'un'],
                bounds: [-180.0, -90.0, 180.0, 90.0],
                downloadUrl: 'https://unstats.un.org/sdgs/files/data/geo_sdg_indicators.geojson',
                apiEndpoint: 'https://unstats.un.org/sdgs/api/v1',
                recordCount: 50000,
                lastUpdated: '2024-02-01',
                license: 'CC BY 3.0 IGO'
            });
        }
        
        // Add a generic one if no specific match or few results
        if (fallback.length === 0 || fallback.length < 3) {
             fallback.push({
                id: `ai-generic-${Math.random().toString(36).substring(7)}`,
                title: `${query.charAt(0).toUpperCase() + query.slice(1)} Geospatial Data Example`,
                description: `A sample dataset related to '${query}' from a generic open data portal, containing basic geographic features.`,
                source: sources[0] || 'opendata',
                format: 'GeoJSON',
                quality: 'medium',
                tags: [queryLower.split(' ')[0], 'geospatial', 'sample'],
                bounds: [-100.0, 30.0, -70.0, 45.0], // Default US bounds
                downloadUrl: `https://example.com/datasets/${queryLower.replace(/\s/g, '-')}/data.geojson`,
                apiEndpoint: `https://api.example.com/data/${queryLower.replace(/\s/g, '-')}/v1`,
                recordCount: Math.floor(Math.random() * 5000) + 100,
                lastUpdated: '2024-01-01',
                license: 'Public Domain'
            });
        }

        return fallback.slice(0, 5); // Limit to top 5 for fallback
    }

    async suggestFieldMappings(sourceFields, targetSchema) {
        this.isProcessing = true;
        await this.delay(1000);

        const mappings = {};
        
        // Simple field mapping logic (in a real system, this would use ML)
        const fieldMappingRules = {
            'name': ['title', 'label', 'name', 'description'],
            'geometry': ['geom', 'shape', 'the_geom', 'wkb_geometry'],
            'id': ['objectid', 'fid', 'gid', 'id', 'uid'],
            'type': ['category', 'class', 'type', 'kind']
        };

        for (const [targetField, sourcePatterns] of Object.entries(fieldMappingRules)) {
            const matchedField = sourceFields.find(field => 
                sourcePatterns.some(pattern => 
                    field.toLowerCase().includes(pattern.toLowerCase())
                )
            );
            
            if (matchedField) {
                mappings[targetField] = {
                    sourceField: matchedField,
                    confidence: 0.85,
                    reasoning: `Matched pattern in field name`
                };
            }
        }

        this.isProcessing = false;
        return mappings;
    }

    async validateDataQuality(dataset) {
        this.isProcessing = true;
        await this.delay(800);

        const issues = [];
        const warnings = [];
        const suggestions = [];

        // Simulate data quality checks
        if (Math.random() < 0.3) {
            issues.push({
                type: 'geometry_invalid',
                count: Math.floor(Math.random() * 100),
                severity: 'high',
                description: 'Invalid geometry features detected'
            });
        }

        if (Math.random() < 0.4) {
            warnings.push({
                type: 'missing_attributes',
                count: Math.floor(Math.random() * 50),
                severity: 'medium', 
                description: 'Some features have missing attribute values'
            });
        }

        if (Math.random() < 0.5) {
            suggestions.push({
                type: 'crs_standardization',
                description: 'Consider reprojecting to EPSG:4326 for better interoperability',
                impact: 'performance'
            });
        }

        const qualityScore = Math.max(0, 100 - (issues.length * 20) - (warnings.length * 10));

        this.isProcessing = false;

        return {
            score: qualityScore,
            issues,
            warnings,
            suggestions,
            isValid: issues.length === 0,
            recommendedActions: this.generateRecommendedActions(issues, warnings)
        };
    }

    generateRecommendedActions(issues, warnings) {
        const actions = [];

        if (issues.some(i => i.type === 'geometry_invalid')) {
            actions.push({
                action: 'repair_geometry',
                description: 'Run geometry repair using buffer(0) operation',
                automated: true
            });
        }

        if (warnings.some(w => w.type === 'missing_attributes')) {
            actions.push({
                action: 'fill_missing_values',
                description: 'Fill missing attribute values with defaults or interpolated values',
                automated: false
            });
        }

        return actions;
    }

    async processIntelligentTransformation(sourceData, targetSchema) {
        this.isProcessing = true;
        await this.delay(2000);

        // Simulate AI-driven data transformation
        const transformationPlan = {
            coordinateTransformation: {
                source: 'EPSG:3857',
                target: 'EPSG:4326',
                method: 'proj4'
            },
            attributeMapping: await this.suggestFieldMappings(
                Object.keys(sourceData.properties || {}), 
                targetSchema
            ),
            geometryOperations: [
                { operation: 'simplify', tolerance: 0.001 },
                { operation: 'validate', repair: true }
            ],
            dataEnrichment: {
                addTimestamp: true,
                addSourceMetadata: true,
                calculateBounds: true
            }
        };

        this.isProcessing = false;
        return transformationPlan;
    }

    async discoverRelevantGrants(context = {}) {
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are an expert grant finder specializing in environmental and geospatial funding opportunities. Based on the current context (dataset type, environmental focus, location), identify relevant federal, state, and private grants.

GRANT CATEGORIES TO CONSIDER:
- EPA Environmental Justice grants
- EPA Brownfields Assessment/Cleanup grants  
- EPA Superfund Community Involvement grants
- USDA Rural Development grants
- DOE Clean Energy grants
- FEMA Hazard Mitigation grants
- NSF Geography and Spatial Sciences
- NOAA Climate and Environmental grants
- State environmental funds
- Private foundation environmental grants
- UN development grants (e.g., for SDGs)

Return JSON with relevant grants:
{
  "grants": [
    {
      "title": "Grant program name",
      "agency": "Funding agency",
      "amount": "Typical award range",
      "deadline": "Application deadline or cycle",
      "eligibility": "Who can apply", 
      "relevanceScore": 0.9,
      "description": "What the grant funds",
      "applicationUrl": "Where to apply",
      "tags": ["environmental", "geospatial", "etc"],
      "matchReason": "Why this grant matches the context"
    }
  ]
}`
                    },
                    {
                        role: "user",
                        content: `Find relevant grants for context: Dataset type: ${context.datasetType || 'environmental'}, Focus areas: ${JSON.stringify(context.focusAreas || ['environmental remediation'])}, Location: ${context.location || 'United States'}, Keywords: ${context.keywords || 'geospatial environmental'}`
                    }
                ],
                json: true
            });

            const result = JSON.parse(completion.content);
            return result.grants || [];
            
        } catch (error) {
            console.error('Grant discovery failed:', error);
            return this.getFallbackGrants(context);
        }
    }

    getFallbackGrants(context) {
        // Fallback grants database
        const fallbackGrants = [
            {
                title: "EPA Brownfields Assessment Grants",
                agency: "U.S. EPA",
                amount: "$200,000 - $350,000",
                deadline: "November (annual)",
                eligibility: "Local governments, tribes, nonprofits",
                relevanceScore: 0.92,
                description: "Funding for environmental assessments at brownfield sites",
                applicationUrl: "https://www.epa.gov/brownfields",
                tags: ["brownfields", "environmental assessment"],
                matchReason: "Directly supports environmental site assessment activities"
            },
            {
                title: "USDA Rural Development Community Facilities",
                agency: "USDA",
                amount: "$50,000 - $20M",
                deadline: "Ongoing",
                eligibility: "Rural communities under 20,000",
                relevanceScore: 0.78,
                description: "Infrastructure improvements in rural areas",
                applicationUrl: "https://www.rd.usda.gov/programs-services/community-facilities",
                tags: ["rural development", "infrastructure"],
                matchReason: "Can support GIS and mapping infrastructure projects"
            },
            {
                title: "NSF Geography and Spatial Sciences",
                agency: "National Science Foundation",
                amount: "$150,000 - $500,000",
                deadline: "February/September",
                eligibility: "Academic institutions",
                relevanceScore: 0.85,
                description: "Research in geographic information science",
                applicationUrl: "https://www.nsf.gov/div/index.jsp?div=BCS",
                tags: ["research", "geospatial", "academic"],
                matchReason: "Supports fundamental geospatial research and methodology"
            },
            {
                title: "UNDP Small Grants Programme",
                agency: "United Nations Development Programme (UNDP)",
                amount: "$10,000 - $50,000",
                deadline: "Varies by country",
                eligibility: "Local CSOs and NGOs",
                relevanceScore: 0.88,
                description: "Supports community-based projects addressing global environmental issues and sustainable development.",
                applicationUrl: "https://www.sgp.undp.org/",
                tags: ["sustainability", "community development", "global", "environmental"],
                matchReason: "Relevant for projects with global environmental or sustainable development goals, often using geospatial data for impact monitoring."
            }
        ];

        return fallbackGrants;
    }

    async saveGrant(grant) {
        try {
            const savedGrant = await this.room.collection('saved_grants').create({
                title: grant.title,
                agency: grant.agency,
                amount: grant.amount,
                deadline: grant.deadline,
                eligibility: grant.eligibility,
                description: grant.description,
                applicationUrl: grant.applicationUrl,
                tags: grant.tags,
                relevanceScore: grant.relevanceScore,
                matchReason: grant.matchReason,
                savedAt: new Date().toISOString()
            });

            return savedGrant;
        } catch (error) {
            console.error('Failed to save grant:', error);
            throw new Error('Failed to save grant');
        }
    }

    async getSavedGrants() {
        const grants = this.room.collection('saved_grants').getList();
        return grants.reverse(); // Show newest first
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getProcessingStatus() {
        return this.isProcessing;
    }

    getAvailableModels() {
        return Object.keys(this.models);
    }

    async analyzeDatasetRelevance(dataset, userQuery) {
        await this.delay(500);

        const relevanceFactors = {
            titleMatch: this.calculateTextSimilarity(dataset.title, userQuery),
            descriptionMatch: this.calculateTextSimilarity(dataset.description, userQuery),
            tagMatch: dataset.tags.some(tag => 
                userQuery.toLowerCase().includes(tag.toLowerCase())
            ) ? 0.8 : 0.0,
            qualityScore: dataset.quality === 'high' ? 1.0 : 
                         dataset.quality === 'medium' ? 0.7 : 0.4,
            freshnessScore: this.calculateFreshnessScore(dataset.lastUpdated)
        };

        const overallScore = (
            relevanceFactors.titleMatch * 0.3 +
            relevanceFactors.descriptionMatch * 0.25 +
            relevanceFactors.tagMatch * 0.2 +
            relevanceFactors.qualityScore * 0.15 +
            relevanceFactors.freshnessScore * 0.1
        );

        return {
            score: overallScore,
            factors: relevanceFactors,
            recommendation: overallScore > 0.7 ? 'highly_relevant' :
                          overallScore > 0.4 ? 'relevant' : 'less_relevant'
        };
    }

    calculateTextSimilarity(text1, text2) {
        const words1 = text1.toLowerCase().split(/\s+/);
        const words2 = text2.toLowerCase().split(/\s+/);
        
        const intersection = words1.filter(word => words2.includes(word));
        const union = [...new Set([...words1, ...words2])];
        
        return intersection.length / union.length;
    }

    calculateFreshnessScore(lastUpdated) {
        if (!lastUpdated) return 0.5;
        
        const now = new Date();
        const updated = new Date(lastUpdated);
        const daysSince = (now - updated) / (1000 * 60 * 60 * 24);
        
        if (daysSince < 30) return 1.0;
        if (daysSince < 90) return 0.8;
        if (daysSince < 365) return 0.6;
        return 0.3;
    }
}