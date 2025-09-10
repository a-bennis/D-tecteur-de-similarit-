import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { LayoutService } from '@app/layout/service/app.layout.service';
import { environment } from '../../../environments/environment';
import { ChartData, ChartOptions } from 'chart.js';

interface TicketMetrics {
  totalTickets: number;
  resolvedTickets: number;
  openTickets: number;
  avgResolutionTime: string;
  criticalTickets: number;
  ticketsThisMonth: number;
}

interface TicketData {
  id: string;
  title: string;
  status: string;
  priority: string;
  assignee: string;
  createdDate: string;
  resolvedDate?: string;
  resolutionTime?: number;
  labels: string[];
}

@Component({
  selector: 'app-tickets-dashboard',
  templateUrl: './tickets-dashboard.component.html',
  styleUrls: ['./tickets-dashboard.component.scss']
})
export class TicketsDashboardComponent implements OnInit, OnDestroy {
  
  // Loading states
  dashboardLoading = true;
  dataError: string | boolean = false;
  
  // Core metrics
  ticketMetrics: TicketMetrics = {
    totalTickets: 0,
    resolvedTickets: 0,
    openTickets: 0,
    avgResolutionTime: '0 days',
    criticalTickets: 0,
    ticketsThisMonth: 0
  };

  // Recent tickets data
  recentTickets: TicketData[] = [];

  // Chart data
  statusDistributionData: any = {};
  statusDistributionOptions: any = {};
  
  priorityDistributionData: any = {};
  priorityDistributionOptions: any = {};
  
  monthlyTrendsData: any = {};
  monthlyTrendsOptions: any = {};
  
  resolutionTimeData: any = {};
  resolutionTimeOptions: any = {};
  
  assigneeWorkloadData: any = {};
  assigneeWorkloadOptions: any = {};

  private subscription: Subscription = new Subscription();

  constructor(
    public layoutService: LayoutService,
    private http: HttpClient
  ) {
    this.subscription.add(
      this.layoutService.configUpdate$.subscribe(() => {
        this.initChartsOptions();
      })
    );
  }

  ngOnInit(): void {
    this.initChartsOptions();
    this.loadDashboardData();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  private async loadTicketsData(): Promise<void> {
    try {
      this.dashboardLoading = true;
      this.dataError = false;

      // Load metrics
      await this.loadTicketMetrics();
      
      // Load chart data
      await Promise.all([
        this.loadStatusDistribution(),
        this.loadPriorityDistribution(),
        this.loadMonthlyTrends(),
        this.loadResolutionTimeData(),
        this.loadAssigneeWorkload(),
        this.loadRecentTickets()
      ]);

    } catch (error) {
      console.error('Error loading tickets data:', error);
      this.dataError = true;
    } finally {
      this.dashboardLoading = false;
    }
  }

  private async loadTicketMetrics(): Promise<void> {
    try {
      const response = await this.http.get<any>(`${environment.apiUrl}/neo4j/tickets/metrics`).toPromise();
      
      this.ticketMetrics = {
        totalTickets: response.totalTickets || 0,
        resolvedTickets: response.resolvedTickets || 0,
        openTickets: response.openTickets || 0,
        avgResolutionTime: response.avgResolutionTime || '0 days',
        criticalTickets: response.criticalTickets || 0,
        ticketsThisMonth: response.ticketsThisMonth || 0
      };
      
    } catch (error) {
      console.error('Error loading ticket metrics:', error);
    }
  }

  private async loadStatusDistribution(): Promise<void> {
    try {
      const response = await this.http.get<any>(`${environment.apiUrl}/neo4j/tickets/status-distribution`).toPromise();
      
      this.statusDistributionData = {
        labels: response.labels || ['Open', 'In Progress', 'Resolved', 'Closed'],
        datasets: [{
          data: response.data || [0, 0, 0, 0],
          backgroundColor: ['#FF6384', '#36A2EB', '#4BC0C0', '#FFCE56'],
          borderWidth: 0
        }]
      };
      
    } catch (error) {
      console.error('Error loading status distribution:', error);
    }
  }

  private async loadPriorityDistribution(): Promise<void> {
    try {
      const response = await this.http.get<any>(`${environment.apiUrl}/neo4j/tickets/priority-distribution`).toPromise();
      
      this.priorityDistributionData = {
        labels: response.labels || ['Critical', 'High', 'Medium', 'Low'],
        datasets: [{
          data: response.data || [0, 0, 0, 0],
          backgroundColor: ['#FF4757', '#FF6B35', '#FFA726', '#66BB6A'],
          borderWidth: 0
        }]
      };
      
    } catch (error) {
      console.error('Error loading priority distribution:', error);
    }
  }

  private async loadMonthlyTrends(): Promise<void> {
    try {
      const response = await this.http.get<any>(`${environment.apiUrl}/neo4j/tickets/monthly-trends`).toPromise();
      
      this.monthlyTrendsData = {
        labels: response.labels || [],
        datasets: [
          {
            label: 'Tickets Created',
            data: response.created || [],
            borderColor: '#42A5F5',
            backgroundColor: 'rgba(66, 165, 245, 0.1)',
            tension: 0.4
          },
          {
            label: 'Tickets Resolved',
            data: response.resolved || [],
            borderColor: '#66BB6A',
            backgroundColor: 'rgba(102, 187, 106, 0.1)',
            tension: 0.4
          }
        ]
      };
      
    } catch (error) {
      console.error('Error loading monthly trends:', error);
    }
  }

  private async loadResolutionTimeData(): Promise<void> {
    try {
      const response = await this.http.get<any>(`${environment.apiUrl}/neo4j/tickets/resolution-time`).toPromise();
      
      this.resolutionTimeData = {
        labels: response.labels || ['< 1 day', '1-3 days', '3-7 days', '1-2 weeks', '> 2 weeks'],
        datasets: [{
          label: 'Number of Tickets',
          data: response.data || [0, 0, 0, 0, 0],
          backgroundColor: '#8E24AA',
          borderColor: '#8E24AA',
          borderWidth: 1
        }]
      };
      
    } catch (error) {
      console.error('Error loading resolution time data:', error);
    }
  }

  private async loadAssigneeWorkload(): Promise<void> {
    try {
      const response = await this.http.get<any>(`${environment.apiUrl}/neo4j/tickets/assignee-workload`).toPromise();
      
      this.assigneeWorkloadData = {
        labels: response.labels || [],
        datasets: [{
          label: 'Active Tickets',
          data: response.data || [],
          backgroundColor: '#26A69A',
          borderColor: '#26A69A',
          borderWidth: 1
        }]
      };
      
    } catch (error) {
      console.error('Error loading assignee workload:', error);
    }
  }

  private async loadRecentTickets(): Promise<void> {
    try {
      const response = await this.http.get<TicketData[]>(`${environment.apiUrl}/neo4j/tickets/recent`).toPromise();
      this.recentTickets = response || [];
    } catch (error) {
      console.error('Error loading recent tickets:', error);
    }
  }

  private initChartsOptions(): void {
    const documentStyle = getComputedStyle(document.documentElement);
    const textColor = documentStyle.getPropertyValue('--text-color');
    const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
    const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

    this.statusDistributionOptions = {
      plugins: {
        legend: {
          labels: {
            usePointStyle: true,
            color: textColor
          }
        }
      },
      responsive: true,
      maintainAspectRatio: false
    };

    this.priorityDistributionOptions = {
      plugins: {
        legend: {
          labels: {
            usePointStyle: true,
            color: textColor
          }
        }
      },
      responsive: true,
      maintainAspectRatio: false
    };

    this.monthlyTrendsOptions = {
      plugins: {
        legend: {
          labels: {
            color: textColor
          }
        }
      },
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

    this.resolutionTimeOptions = {
      plugins: {
        legend: {
          labels: {
            color: textColor
          }
        }
      },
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

    this.assigneeWorkloadOptions = {
      indexAxis: 'y',
      plugins: {
        legend: {
          labels: {
            color: textColor
          }
        }
      },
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

  // Utility methods
  getStatusSeverity(status: string): string {
    switch (status?.toLowerCase()) {
      case 'open': return 'danger';
      case 'in progress': return 'warning';
      case 'resolved': return 'success';
      case 'closed': return 'info';
      default: return 'secondary';
    }
  }

  getPrioritySeverity(priority: string): string {
    switch (priority?.toLowerCase()) {
      case 'critical': return 'danger';
      case 'high': return 'warning';
      case 'medium': return 'info';
      case 'low': return 'success';
      default: return 'secondary';
    }
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('fr-FR');
  }

  getCurrentDateTime(): string {
    return new Date().toLocaleString('fr-FR', {
      year: 'numeric',
      month: '2-digit', 
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  refreshData(): void {
    this.loadDashboardData();
  }

  async loadDashboardData(): Promise<void> {
    this.dashboardLoading = true;
    this.dataError = false;

    try {
      // Appel unique à l'endpoint consolidé
      const response = await this.http.get<any>(`${environment.apiUrl}/analytics/tickets`).toPromise();
      
      if (response.status === 'success' && response.data) {
        const data = response.data;
        
        // Métriques principales
        this.ticketMetrics = data.metrics || {
          totalTickets: 0,
          resolvedTickets: 0,
          openTickets: 0,
          avgResolutionTime: '0 days',
          criticalTickets: 0,
          ticketsThisMonth: 0
        };

        // Distribution par statut
        if (data.statusDistribution) {
          this.statusDistributionData = {
            labels: data.statusDistribution.labels || [],
            datasets: [{
              data: data.statusDistribution.data || [],
              backgroundColor: ['#42A5F5', '#FFA726', '#66BB6A', '#EF5350', '#AB47BC'],
              hoverBackgroundColor: ['#64B5F6', '#FFB74D', '#81C784', '#E57373', '#BA68C8']
            }]
          };
        }

        // Distribution par priorité
        if (data.priorityDistribution) {
          this.priorityDistributionData = {
            labels: data.priorityDistribution.labels || [],
            datasets: [{
              data: data.priorityDistribution.data || [],
              backgroundColor: ['#EF5350', '#FFA726', '#42A5F5', '#66BB6A'],
              hoverBackgroundColor: ['#E57373', '#FFB74D', '#64B5F6', '#81C784']
            }]
          };
        }

        // Tendances mensuelles
        if (data.monthlyTrends) {
          this.monthlyTrendsData = {
            labels: data.monthlyTrends.labels || [],
            datasets: [
              {
                label: 'Créés',
                data: data.monthlyTrends.created || [],
                borderColor: '#42A5F5',
                backgroundColor: 'rgba(66, 165, 245, 0.1)',
                tension: 0.4
              },
              {
                label: 'Résolus',
                data: data.monthlyTrends.resolved || [],
                borderColor: '#66BB6A',
                backgroundColor: 'rgba(102, 187, 106, 0.1)',
                tension: 0.4
              }
            ]
          };
        }

        // Temps de résolution
        if (data.resolutionTime) {
          this.resolutionTimeData = {
            labels: data.resolutionTime.labels || [],
            datasets: [{
              label: 'Nombre de tickets',
              data: data.resolutionTime.data || [],
              backgroundColor: ['#66BB6A', '#42A5F5', '#FFA726', '#FF7043', '#EF5350'],
              borderColor: ['#4CAF50', '#2196F3', '#FF9800', '#FF5722', '#F44336'],
              borderWidth: 1
            }]
          };
        }

        // Charge de travail par assigné
        if (data.assigneeWorkload) {
          this.assigneeWorkloadData = {
            labels: data.assigneeWorkload.labels || [],
            datasets: [{
              label: 'Tickets actifs',
              data: data.assigneeWorkload.data || [],
              backgroundColor: '#42A5F5',
              borderColor: '#1976D2',
              borderWidth: 1
            }]
          };
        }

        // Tickets récents
        this.recentTickets = data.recentTickets || [];

      } else {
        throw new Error(response.error || 'Erreur lors du chargement des données');
      }

    } catch (error: any) {
      console.error('Erreur lors du chargement des données:', error);
      this.dataError = `Erreur: ${error.status} - ${error.message || error.statusText || 'Erreur inconnue'}`;
      
      // Set default values
      this.ticketMetrics = {
        totalTickets: 0,
        resolvedTickets: 0,
        openTickets: 0,
        avgResolutionTime: 'N/A',
        criticalTickets: 0,
        ticketsThisMonth: 0
      };
      
      this.recentTickets = [];
      
      // Initialize empty charts
      this.statusDistributionData = { labels: [], datasets: [] };
      this.priorityDistributionData = { labels: [], datasets: [] };
      this.monthlyTrendsData = { labels: [], datasets: [] };
      this.resolutionTimeData = { labels: [], datasets: [] };
      this.assigneeWorkloadData = { labels: [], datasets: [] };
    } finally {
      this.dashboardLoading = false;
    }
  }
} 