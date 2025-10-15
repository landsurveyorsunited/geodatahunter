// Job Management Module
export class JobManager {
    constructor() {
        this.jobs = new Map();
        this.jobQueue = [];
        this.activeJobs = [];
        this.completedJobs = [];
        this.jobIdCounter = 1;
    }

    async startIngestionJob(datasetId) {
        const job = {
            id: `job_${this.jobIdCounter++}`,
            datasetId,
            type: 'ingestion',
            status: 'queued',
            progress: 0,
            startTime: new Date(),
            stages: ['validate', 'transform', 'load', 'index'],
            currentStage: 0,
            logs: []
        };

        this.jobs.set(job.id, job);
        this.jobQueue.push(job);
        
        // Start processing after a short delay
        setTimeout(() => this.processJob(job.id), 1000);
        
        this.updateJobsUI();
        return job;
    }

    async processJob(jobId) {
        const job = this.jobs.get(jobId);
        if (!job) return;

        // Move to active jobs
        job.status = 'processing';
        this.activeJobs.push(job);
        this.jobQueue = this.jobQueue.filter(j => j.id !== jobId);

        const stages = [
            { name: 'Validating data structure', duration: 2000 },
            { name: 'Transforming coordinates', duration: 3000 },
            { name: 'Loading to database', duration: 4000 },
            { name: 'Creating spatial indexes', duration: 2500 }
        ];

        for (let i = 0; i < stages.length; i++) {
            job.currentStage = i;
            job.logs.push(`${new Date().toLocaleTimeString()}: ${stages[i].name}`);
            
            // Simulate stage processing
            await this.simulateStageProgress(job, stages[i].duration);
        }

        // Complete the job
        job.status = 'completed';
        job.progress = 100;
        job.endTime = new Date();
        job.logs.push(`${new Date().toLocaleTimeString()}: Job completed successfully`);

        // Move to completed jobs
        this.activeJobs = this.activeJobs.filter(j => j.id !== jobId);
        this.completedJobs.unshift(job);

        this.updateJobsUI();
    }

    async simulateStageProgress(job, duration) {
        const steps = 20;
        const stepDuration = duration / steps;
        const baseProgress = (job.currentStage / job.stages.length) * 100;
        const stageProgress = 100 / job.stages.length;

        for (let step = 0; step <= steps; step++) {
            job.progress = baseProgress + (step / steps) * stageProgress;
            this.updateJobsUI();
            await new Promise(resolve => setTimeout(resolve, stepDuration));
        }
    }

    updateJobStatuses() {
        // Simulate some job status updates
        this.activeJobs.forEach(job => {
            if (Math.random() < 0.1) { // 10% chance to add a log entry
                const messages = [
                    'Processing features',
                    'Validating geometry',
                    'Applying transformations',
                    'Updating indexes'
                ];
                const message = messages[Math.floor(Math.random() * messages.length)];
                job.logs.push(`${new Date().toLocaleTimeString()}: ${message}`);
            }
        });

        this.updateJobsUI();
    }

    updateJobsUI() {
        this.updateActiveJobsUI();
        this.updateJobQueueUI();
    }

    updateActiveJobsUI() {
        const container = document.getElementById('activeJobs');
        if (!container) return;

        if (this.activeJobs.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4 text-gray-400">
                    <i class="fas fa-tasks text-2xl mb-2"></i>
                    <p class="text-sm">No active jobs</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.activeJobs.map(job => `
            <div class="bg-gray-700 rounded-lg p-3">
                <div class="flex items-center justify-between mb-2">
                    <h4 class="text-sm font-medium">${job.id}</h4>
                    <span class="text-xs text-green-400 status-processing">Processing</span>
                </div>
                <div class="mb-2">
                    <div class="flex items-center justify-between text-xs mb-1">
                        <span>Stage: ${job.stages[job.currentStage]}</span>
                        <span>${Math.round(job.progress)}%</span>
                    </div>
                    <div class="w-full bg-gray-600 rounded-full h-2">
                        <div class="bg-blue-500 h-2 rounded-full transition-all duration-300 job-progress" 
                             style="width: ${job.progress}%"></div>
                    </div>
                </div>
                <div class="flex items-center justify-between">
                    <span class="text-xs text-gray-400">Dataset: ${job.datasetId}</span>
                    <button onclick="app.viewJobLogs('${job.id}')" 
                            class="text-xs text-blue-400 hover:text-blue-300">View Logs</button>
                </div>
            </div>
        `).join('');
    }

    updateJobQueueUI() {
        const container = document.getElementById('jobQueue');
        if (!container) return;

        if (this.jobQueue.length === 0) {
            container.innerHTML = `
                <div class="text-center py-2 text-gray-400">
                    <p class="text-xs">Queue is empty</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.jobQueue.map((job, index) => `
            <div class="flex items-center justify-between p-2 bg-gray-700 rounded text-sm">
                <span class="text-xs">#${index + 1} ${job.id}</span>
                <span class="text-xs text-yellow-400">Queued</span>
            </div>
        `).join('');
    }

    getActiveJobs() {
        return this.activeJobs;
    }

    getCompletedJobs() {
        return this.completedJobs.slice(0, 10); // Return last 10 completed
    }

    viewJobLogs(jobId) {
        const job = this.jobs.get(jobId);
        if (!job) return;

        // Create a simple modal for logs
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center';
        modal.innerHTML = `
            <div class="bg-gray-800 rounded-lg p-6 max-w-2xl w-full mx-4 max-h-96 overflow-hidden">
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-lg font-medium">Job Logs - ${jobId}</h3>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-300">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="bg-gray-900 rounded p-4 font-mono text-sm max-h-64 overflow-y-auto">
                    ${job.logs.map(log => `<div class="mb-1">${log}</div>`).join('')}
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

    async refresh() {
        // Refresh job statuses from backend
        await new Promise(resolve => setTimeout(resolve, 500));
        this.updateJobsUI();
    }

    loadMockJobs() {
        // Add some mock completed jobs
        for (let i = 0; i < 3; i++) {
            const job = {
                id: `job_${this.jobIdCounter++}`,
                datasetId: `ds00${i + 1}`,
                type: 'ingestion',
                status: 'completed',
                progress: 100,
                startTime: new Date(Date.now() - Math.random() * 86400000),
                endTime: new Date(Date.now() - Math.random() * 3600000),
                stages: ['validate', 'transform', 'load', 'index'],
                currentStage: 4,
                logs: [
                    '10:30:15: Started data validation',
                    '10:30:45: Validation completed successfully',
                    '10:31:00: Starting coordinate transformation',
                    '10:32:15: Transformation completed',
                    '10:32:30: Loading to database',
                    '10:35:20: Database load completed',
                    '10:35:30: Creating spatial indexes',
                    '10:36:45: Job completed successfully'
                ]
            };

            this.jobs.set(job.id, job);
            this.completedJobs.push(job);
        }

        this.updateJobsUI();
    }
}

// Add global function for viewing logs
window.app = window.app || {};
window.app.viewJobLogs = function(jobId) {
    // This will be overridden by the main app instance
    console.log('View logs for job:', jobId);
};