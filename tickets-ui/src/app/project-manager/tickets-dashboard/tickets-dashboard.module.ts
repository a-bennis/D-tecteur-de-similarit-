import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChartModule } from 'primeng/chart';
import { MenuModule } from 'primeng/menu';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { StyleClassModule } from 'primeng/styleclass';
import { PanelMenuModule } from 'primeng/panelmenu';
import { AvatarModule } from 'primeng/avatar';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { CardModule } from 'primeng/card';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { TicketsDashboardComponent } from './tickets-dashboard.component';
import { TicketsDashboardRoutingModule } from './tickets-dashboard-routing.module';

@NgModule({
  declarations: [TicketsDashboardComponent],
  imports: [
    AvatarModule,
    CommonModule,
    FormsModule,
    ChartModule,
    MenuModule,
    TableModule,
    ButtonModule,
    StyleClassModule,
    PanelMenuModule,
    ProgressSpinnerModule,
    CardModule,
    TagModule,
    TooltipModule,
    TicketsDashboardRoutingModule,
  ],
})
export class TicketsDashboardModule {
  constructor() {
    console.log('TicketsDashboardModule loaded');
  }
} 