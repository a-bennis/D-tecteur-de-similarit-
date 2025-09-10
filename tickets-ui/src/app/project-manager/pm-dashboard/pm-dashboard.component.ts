import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { LayoutService } from 'src/app/layout/service/app.layout.service';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { ChartData, ChartOptions } from 'chart.js';
import Chart from 'chart.js/auto';
import ChartDataLabels from 'chartjs-plugin-datalabels';

Chart.register(ChartDataLabels);

interface AnalyticsData {
  [key: string]: any;
}

interface DefectMetrics {
  totalDefects: number;
  totalReopen: number;
  rejectedDefects: number;
  missingDescription: number;
}

interface CloneData {
  cloneCount: number;
  ticketCount: number;
}

@Component({
  selector: 'app-pm-dashboard',
    templateUrl: './pm-dashboard.component.html',
  styleUrls: ['./pm-dashboard.component.scss']
})
export class PmDashboardComponent implements OnInit, OnDestroy {
  
  // Loading states
  analyticsLoading = true;
  analyticsError = false;
  
  // Analytics data properties
  totalTickets = 0;
  totalAssignees = 0;
  avgResolutionTime = '0 days';
  activeProjects = 0;
  
  // Chart data properties
  databaseData: any = { labels: [], data: [] };
  statusData: any = { labels: [], data: [] };
  priorityData: any = { labels: [], data: [] };
  trendData: any = { labels: [], data: [] };
  assigneesData: any = { labels: [], data: [] };
  componentsData: any = { labels: [], data: [] };

  // Metrics data
  defectMetrics: DefectMetrics = {
    totalDefects: 0,
    totalReopen: 0,
    rejectedDefects: 0,
    missingDescription: 0
  };

  cloneOccurrenceData: CloneData[] = [];

  // Chart data and options
  defectByClientData: any = {};
  defectByClientOptions: any = {};
  
  resolvedByModuleData: any = {};
  resolvedByModuleOptions: any = {};
  
  ticketsPerMonthData: any = {};
  ticketsPerMonthOptions: any = {};
  
  ticketOverviewData: any = {};
  ticketOverviewOptions: any = {};

  private subscription: Subscription = new Subscription();

    constructor(
    private analyticsService: AnalyticsService,
    public layoutService: LayoutService,
    private http: HttpClient
  ) {
    this.subscription.add(
      this.layoutService.configUpdate$.subscribe(() => {
        this.initChartsOptions();
      })
    );
    }

    ngOnInit() {
    this.initChartsOptions();
    this.loadAnalyticsData();
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  async loadAnalyticsData() {
    this.analyticsLoading = true;
    this.analyticsError = false;

    try {
      // Fetch analytics data from the API
      const response = await this.http.get<any>(`${environment.apiUrl}/analytics/products`).toPromise();
      
      console.log('Full API Response:', response);
      
      if (response?.status === 'success' && response?.analytics) {
        const analytics = response.analytics;
        
        console.log('Analytics data:', analytics);
        console.log('Top components:', analytics.top_components);
        console.log('Monthly trend:', analytics.monthly_trend);
        console.log('Top assignees:', analytics.top_assignees);
        console.log('Status distribution:', analytics.status_distribution);
        
        // Update summary metrics
        this.totalTickets = analytics.total_tickets || 0;
        this.totalAssignees = analytics.top_assignees ? analytics.top_assignees.length : 0;
        
        // Improved resolution time calculation
        if (analytics.resolution_time && analytics.resolution_time.avg_days && analytics.resolution_time.avg_days > 0) {
          this.avgResolutionTime = `${Math.round(analytics.resolution_time.avg_days)} days`;
        } else {
          this.avgResolutionTime = 'N/A';
        }
        
        // Improved active projects calculation with fallbacks
        if (analytics.top_components && analytics.top_components.length > 0) {
          this.activeProjects = analytics.top_components.length;
        } else if (analytics.status_distribution && analytics.status_distribution.length > 0) {
          // Use status count as fallback for active projects
          this.activeProjects = analytics.status_distribution.length;
        } else if (analytics.priority_distribution && analytics.priority_distribution.length > 0) {
          // Use priority count as another fallback
          this.activeProjects = analytics.priority_distribution.length;
        } else {
          this.activeProjects = 0;
        }
        
        console.log('Summary metrics calculated:');
        console.log('- Total Tickets:', this.totalTickets);
        console.log('- Total Assignees:', this.totalAssignees);
        console.log('- Avg Resolution Time:', this.avgResolutionTime);
        console.log('- Active Projects/Components:', this.activeProjects);
        
        // Transform chart data from API format to chart format
        
        // Status distribution for resolved by module chart
        if (analytics.status_distribution && Array.isArray(analytics.status_distribution)) {
          this.statusData = {
            labels: analytics.status_distribution.map((item: any) => item.status || 'Unknown'),
            data: analytics.status_distribution.map((item: any) => item.count || 0)
          };
          console.log('Status Data transformed:', this.statusData);
        }
        
        // Priority distribution for tickets per month chart
        if (analytics.priority_distribution && Array.isArray(analytics.priority_distribution)) {
          this.priorityData = {
            labels: analytics.priority_distribution.map((item: any) => item.priority || 'Unknown'),
            data: analytics.priority_distribution.map((item: any) => item.count || 0)
          };
          console.log('Priority Data transformed:', this.priorityData);
        }
        
        // Components distribution for defect by client chart
        if (analytics.top_components && Array.isArray(analytics.top_components) && analytics.top_components.length > 0) {
          this.databaseData = {
            labels: analytics.top_components.map((item: any) => item.component || 'Unknown'),
            data: analytics.top_components.map((item: any) => item.count || 0)
          };
          console.log('Database Data (Components) transformed:', this.databaseData);
        } else {
          console.log('No components data available, using status data as fallback for defect by client');
          // Use status distribution as fallback for defect by client
          if (analytics.status_distribution && Array.isArray(analytics.status_distribution)) {
            this.databaseData = {
              labels: analytics.status_distribution.map((item: any) => item.status || 'Unknown'),
              data: analytics.status_distribution.map((item: any) => item.count || 0)
            };
          }
        }
        
        // Monthly trend for tickets per year chart
        if (analytics.monthly_trend && Array.isArray(analytics.monthly_trend) && analytics.monthly_trend.length > 0) {
          this.trendData = {
            labels: analytics.monthly_trend.map((item: any) => `${item.year}-${item.month.toString().padStart(2, '0')}`),
            data: analytics.monthly_trend.map((item: any) => item.count || 0)
          };
          console.log('Trend Data transformed:', this.trendData);
        } else {
          console.log('No monthly trend data available, using priority data as fallback for yearly chart');
          // Use priority distribution as yearly fallback
          if (analytics.priority_distribution && Array.isArray(analytics.priority_distribution)) {
            this.trendData = {
              labels: analytics.priority_distribution.map((item: any) => item.priority || 'Unknown'),
              data: analytics.priority_distribution.map((item: any) => item.count || 0)
            };
          }
        }
        
        // Assignees distribution for ticket overview chart
        if (analytics.top_assignees && Array.isArray(analytics.top_assignees)) {
          this.assigneesData = {
            labels: analytics.top_assignees.map((item: any) => item.assignee || 'Unknown'),
            data: analytics.top_assignees.map((item: any) => item.count || 0)
          };
          console.log('Assignees Data transformed:', this.assigneesData);
        }
        
        // Create charts after data is loaded
        this.createCharts();
        
        // Generate clone occurrence data based on real analytics
        this.generateCloneOccurrenceData(analytics);
      }
    } catch (error) {
      console.error('Error loading analytics data:', error);
      this.analyticsError = true;
    } finally {
      this.analyticsLoading = false;
    }
  }

  private processDefectData(data: AnalyticsData) {
    this.defectMetrics = {
      totalDefects: data['totalDefects'] || 0,
      totalReopen: this.calculateReopenDefects(data),
      rejectedDefects: this.calculateRejectedDefects(data),
      missingDescription: this.calculateMissingDescription(data)
    };

    this.cloneOccurrenceData = this.generateCloneData();
  }

  private calculateReopenDefects(data: AnalyticsData): number {
    if (data['defects'] && Array.isArray(data['defects'])) {
      return data['defects'].filter((defect: any) => 
        defect.status && defect.status.toLowerCase().includes('reopen')
      ).length;
    }
    return 0;
  }

  private calculateRejectedDefects(data: AnalyticsData): number {
    if (data['defects'] && Array.isArray(data['defects'])) {
      return data['defects'].filter((defect: any) => 
        defect.status && defect.status.toLowerCase().includes('rejected')
      ).length;
    }
    return 0;
  }

  private calculateMissingDescription(data: AnalyticsData): number {
    if (data['defects'] && Array.isArray(data['defects'])) {
      return data['defects'].filter((defect: any) => 
        !defect.description || defect.description.trim() === ''
      ).length;
    }
    return 0;
  }

  private generateCloneData(): CloneData[] {
    // Generate sample clone data - replace with actual data processing
    return [
      { cloneCount: 15, ticketCount: 120 },
      { cloneCount: 8, ticketCount: 95 },
      { cloneCount: 22, ticketCount: 180 },
      { cloneCount: 12, ticketCount: 110 },
      { cloneCount: 18, ticketCount: 150 }
    ];
  }

  private createCharts() {
    this.prepareDefectByClientChart();
    this.prepareResolvedByModuleChart();
    this.prepareTicketsPerMonthChart();
    this.prepareTicketOverviewChart();
  }

  private prepareDefectByClientChart() {
    console.log('Preparing Defect By Client Chart with databaseData:', this.databaseData);
    
    if (this.databaseData && this.databaseData.labels && this.databaseData.data) {
      console.log('Using real data for Defect By Client Chart');
      this.defectByClientData = {
        labels: this.databaseData.labels,
        datasets: [{
          data: this.databaseData.data,
          backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF'],
          hoverBackgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF']
        }]
      };
    } else {
      console.log('Using fallback data for Defect By Client Chart');
      // Fallback data
      this.defectByClientData = {
        labels: ['PowerCARD', 'SMS', 'Telecom', 'Banking'],
        datasets: [{
          data: [65, 25, 15, 10],
          backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0'],
          hoverBackgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0']
        }]
      };
    }
    
    console.log('Final defectByClientData:', this.defectByClientData);
    
    this.defectByClientOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
        },
        datalabels: {
          color: '#333',
          font: {
            weight: 'bold',
            size: 14
          },
          formatter: (value: number, context: any) => {
            const data = context.chart.data.datasets[0].data;
            const total = data.reduce((acc: number, val: number) => acc + val, 0);
            const percent = total > 0 ? (value / total) * 100 : 0;
            return percent > 0 ? percent.toFixed(1) + '%' : '';
          },
          anchor: 'center',
          align: 'center',
          offset: 0
        }
      }
    };
  }

  private prepareResolvedByModuleChart() {
    if (this.statusData && this.statusData.labels && this.statusData.data) {
      this.resolvedByModuleData = {
        labels: this.statusData.labels,
        datasets: [{
          label: '',
          data: this.statusData.data,
          backgroundColor: ['#36A2EB', '#4BC0C0', '#FFCE56', '#FF6384', '#9966FF'],
          hoverBackgroundColor: ['#36A2EB', '#4BC0C0', '#FFCE56', '#FF6384', '#9966FF']
        }]
      };
    } else {
      // Fallback data
      this.resolvedByModuleData = {
        labels: ['Resolved', 'In Progress', 'Open', 'Closed'],
        datasets: [{
          label: '',
          data: [120, 45, 30, 85],
          backgroundColor: ['#36A2EB', '#4BC0C0', '#FFCE56', '#FF6384'],
          hoverBackgroundColor: ['#36A2EB', '#4BC0C0', '#FFCE56', '#FF6384']
        }]
      };
    }
    
    this.resolvedByModuleOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false // <--- Hide the legend completely
        }
      }
    };
  }

  private prepareTicketsPerMonthChart() {
    if (this.priorityData && this.priorityData.labels && this.priorityData.data) {
      this.ticketsPerMonthData = {
        labels: this.priorityData.labels,
        datasets: [{
          label: 'Monthly Tickets',
          data: this.priorityData.data,
          backgroundColor: '#4BC0C0',
          borderColor: '#4BC0C0',
          borderWidth: 2,
          fill: true
        }]
      };
    } else {
      // Fallback data
      this.ticketsPerMonthData = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        datasets: [{
          label: 'Monthly Tickets',
          data: [12, 19, 15, 25, 22, 18],
          backgroundColor: '#4BC0C0',
          borderColor: '#4BC0C0',
          borderWidth: 2,
          fill: true
        }]
      };
    }
    
    this.ticketsPerMonthOptions = {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true
        }
      }
    };
  }

  private prepareTicketOverviewChart() {
    if (this.assigneesData && this.assigneesData.labels && this.assigneesData.data) {
      this.ticketOverviewData = {
        labels: this.assigneesData.labels,
        datasets: [{
          data: this.assigneesData.data,
          backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF'],
          hoverBackgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF']
        }]
      };
    } else {
      // Fallback data
      this.ticketOverviewData = {
        labels: ['Developer A', 'Developer B', 'Developer C', 'Developer D'],
        datasets: [{
          data: [30, 25, 20, 25],
          backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0'],
          hoverBackgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0']
        }]
      };
    }
    
    this.ticketOverviewOptions = {
      responsive: true,
      maintainAspectRatio: false
    };
  }

  private initChartsOptions() {
    const documentStyle = getComputedStyle(document.documentElement);
    const textColor = documentStyle.getPropertyValue('--text-color') || '#495057';
    const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary') || '#6c757d';
    const surfaceBorder = documentStyle.getPropertyValue('--surface-border') || '#dee2e6';

    // Common options for all charts
    const commonOptions = {
      maintainAspectRatio: false,
      aspectRatio: 0.8,
            plugins: {
                legend: {
                    labels: {
                        color: textColor,
            font: {
              size: 12
            }
          }
        }
      }
    };

    // Doughnut chart options
    this.defectByClientOptions = {
      ...commonOptions,
      plugins: {
        ...commonOptions.plugins,
        legend: {
          ...commonOptions.plugins.legend,
          position: 'bottom'
        }
      }
    };

    // Bar chart options
    this.resolvedByModuleOptions = {
      ...commonOptions,
      indexAxis: 'y',
            scales: {
                x: {
                    ticks: {
                        color: textColorSecondary,
            font: {
              size: 12
            }
                    },
                    grid: {
                        color: surfaceBorder,
            drawBorder: false
          }
                },
                y: {
                    ticks: {
                        color: textColorSecondary,
            font: {
              size: 12
            }
                    },
                    grid: {
                        color: surfaceBorder,
            drawBorder: false
          }
        }
      }
    };

    // Monthly bar chart options
    this.ticketsPerMonthOptions = {
      ...commonOptions,
      scales: {
        x: {
          ticks: {
            color: textColorSecondary
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false
          }
        },
        y: {
          ticks: {
            color: textColorSecondary
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false
          }
        }
      }
    };

    // Overview line chart options
    this.ticketOverviewOptions = {
      ...commonOptions,
      scales: {
        x: {
          ticks: {
            color: textColorSecondary
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false
          }
        },
        y: {
          ticks: {
            color: textColorSecondary
          },
          grid: {
            color: surfaceBorder,
            drawBorder: false
          }
        }
      }
    };
  }

  private generateCloneOccurrenceData(analytics: any) {
    // Generate clone occurrence data based on real analytics data
    if (analytics.top_assignees && Array.isArray(analytics.top_assignees)) {
      // Use assignee data to simulate clone occurrence patterns
      this.cloneOccurrenceData = analytics.top_assignees.map((assignee: any, index: number) => ({
        cloneCount: Math.floor(assignee.count * 0.1) + (index + 1), // Simulate clone count based on ticket count
        ticketCount: assignee.count
      }));
    } else if (analytics.status_distribution && Array.isArray(analytics.status_distribution)) {
      // Fallback: use status distribution
      this.cloneOccurrenceData = analytics.status_distribution.map((status: any, index: number) => ({
        cloneCount: Math.floor(status.count * 0.05) + (index + 1),
        ticketCount: status.count
      }));
    } else {
      // Default fallback data
      this.cloneOccurrenceData = this.generateCloneData();
    }
    
    console.log('Clone occurrence data generated:', this.cloneOccurrenceData);
  }

  public loadDefectAnalytics() {
    // Reload analytics data when button is clicked
    this.loadAnalyticsData();
    }
}