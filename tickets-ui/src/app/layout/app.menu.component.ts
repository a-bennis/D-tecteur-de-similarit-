import { Component, OnInit } from '@angular/core';
import { LayoutService } from '@app/layout/service/app.layout.service';
import { AuthService } from '@app/core/services/auth.service'; // Assuming you have a service to get user details

@Component({
  selector: 'app-menu',
  templateUrl: './app.menu.component.html',
})
export class AppMenuComponent implements OnInit {
  model: any[] = [];

  constructor(
    public layoutService: LayoutService,
    private authService: AuthService  // Injecting the AuthService to check the role
  ) {}

  ngOnInit() {
    // Simplified menu structure focused on tickets analytics
    this.model = [
      {
        label: 'Analytics',
        items: [
          {
            label: 'Products Dashboard',
            icon: 'pi pi-fw pi-chart-pie',
            routerLink: ['/dashboard'],
            routerLinkActiveOptions: { exact: true },
          },
          {
            label: 'Tickets Dashboard',
            icon: 'pi pi-fw pi-chart-line',
            routerLink: ['/tickets-dashboard'],
            routerLinkActiveOptions: { exact: true },
            badge: 'NEW',
            badgeStyleClass: 'p-badge-info'
          },
        ],
      },
      {
        label: 'Tools',
        icon: 'pi pi-fw pi-wrench',
        items: [
          {
            label: 'Chat Similarity Equipe',
            icon: 'pi pi-fw pi-users',
            routerLink: ['/chat-similarity-equipe'],
            routerLinkActiveOptions: { exact: false },
          },
          {
            label: 'Solutions Équipe IA',
            icon: 'pi pi-fw pi-cog',
            routerLink: ['/solutions-equipe'],
            routerLinkActiveOptions: { exact: false },
            badge: 'NEW',
            badgeStyleClass: 'p-badge-success'
          },
          {
            label: 'Chat Similarity Produit',
            icon: 'pi pi-fw pi-box',
            routerLink: ['/chat-similarity-produit'],
            routerLinkActiveOptions: { exact: false },
          },
        ],
      },
    ];
  }
}
