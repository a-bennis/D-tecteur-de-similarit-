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
import { PmDashboardComponent } from './pm-dashboard.component';
import { PmDashboardsRoutingModule } from './pm-dashboard-routing.module';

@NgModule({
  declarations: [PmDashboardComponent],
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
    PmDashboardsRoutingModule,
  ],
})
export class PmDashboardModule {
  constructor() {
    console.log('PmDashboardModule loaded');
  }
}
