import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AnalyticsData {
  status: string;
  database_type: string;
  analytics: {
    total: number;
    assignees_count: number;
    status_distribution: Array<{ status: string; count: number }>;
    priority_distribution: Array<{ priority: string; count: number }>;
    top_components?: Array<{ component: string; count: number }>;
    top_modules?: Array<{ module: string; count: number }>;
    top_assignees: Array<{ assignee: string; count: number }>;
    monthly_trend: Array<{ year: number; month: number; count: number }>;
    resolution_time?: {
      avg_days: number;
      min_days: number;
      max_days: number;
    };
    top_labels?: Array<{ label: string; count: number }>;
    top_technologies?: Array<{ technology: string; count: number }>;
    top_teams?: Array<{ team: string; count: number }>;
  };
  timestamp: string;
}

export interface CombinedAnalyticsData {
  status: string;
  database_type: string;
  analytics: {
    ticket_counts: {
      equipes: number;
      products: number;
      total: number;
    };
    status_comparison: Array<{ database: string; status: string; count: number }>;
    priority_comparison: Array<{ database: string; priority: string; count: number }>;
    top_assignees_combined: Array<{ database: string; assignee: string; count: number }>;
  };
  timestamp: string;
}

@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {
  private readonly baseUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  /**
   * Get analytics for products tickets
   */
  getProductsAnalytics(): Observable<AnalyticsData> {
    return this.http.get<AnalyticsData>(`${this.baseUrl}/analytics/products`);
  }

  /**
   * Get analytics for equipes tickets
   */
  getEquipesAnalytics(): Observable<AnalyticsData> {
    return this.http.get<AnalyticsData>(`${this.baseUrl}/analytics/equipes`);
  }

  /**
   * Get combined analytics comparing both databases
   */
  getCombinedAnalytics(): Observable<CombinedAnalyticsData> {
    return this.http.get<CombinedAnalyticsData>(`${this.baseUrl}/analytics/combined`);
  }
} 