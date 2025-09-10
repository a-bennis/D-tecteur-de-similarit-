import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AppLayoutComponent } from './layout/app.layout.component';
//import { AuthGuard } from './core/guards/auth.guard';
import { NotfoundComponent } from './shared/components/notfound/notfound.component';

const routes: Routes = [
  // Default redirect to tickets analytics dashboard
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  
  {
    path: '',
    component: AppLayoutComponent,
    children: [
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./project-manager/pm-dashboard/pm-dashboard.module').then(
            (m) => m.PmDashboardModule
          ),
        //canActivate: [AuthGuard],
        data: { 
          roles: ['PROJECT_MANAGER', 'DEVELOPER'], 
          title: 'Tickets Analytics Dashboard',
          description: 'Comprehensive analytics for Products and Equipes tickets'
        },
      },
      {
        path: 'tickets-dashboard',
        loadChildren: () =>
          import('./project-manager/tickets-dashboard/tickets-dashboard.module').then(
            (m) => m.TicketsDashboardModule
          ),
        //canActivate: [AuthGuard],
        data: { 
          roles: ['PROJECT_MANAGER', 'DEVELOPER'], 
          title: 'Tickets Dashboard',
          description: 'Analytics dashboard for ticket data from Neo4j'
        },
      },
      //  Chat Similarity Equipe
      {
        path: 'chat-similarity-equipe',
        loadChildren: () =>
          import('./chat-similarity-equipe/pages/chat.module').then(
            (m) => m.ChatModule
          ),
        //canActivate: [AuthGuard],
        data: { 
          roles: ['PROJECT_MANAGER', 'DEVELOPER'],
          title: 'Jira Equipes Chat',
          description: 'Chat assistant for Jira equipes ticket similarity analysis'
        },
      },
      //  Solutions Équipe (AI-Enhanced)
      {
        path: 'solutions-equipe',
        loadChildren: () =>
          import('./chat-solution-equipe/chat-similarity-equipe.module').then(
            (m) => m.ChatSimilarityEquipeModule
          ),
        //canActivate: [AuthGuard],
        data: { 
          roles: ['PROJECT_MANAGER', 'DEVELOPER'],
          title: 'Solutions Équipe IA',
          description: 'Assistant IA pour générer des solutions basées sur les tickets équipe résolus'
        },
      },
      //  Chat Similarity Produit
      {
        path: 'chat-similarity-produit',
        loadChildren: () =>
          import('./chat-similarity-product/chat-similarity-product.module').then(
            (m) => m.ChatSimilarityEquipeModule
          ),
        //canActivate: [AuthGuard],
        data: { 
          roles: ['PROJECT_MANAGER', 'DEVELOPER'],
          title: 'Jira Products Chat',
          description: 'Chat assistant for Jira products ticket similarity analysis'
        },
      },
    ],
  },
  
  // Auth routes
  {
    path: 'auth',
    loadChildren: () => import('./auth/auth.module').then((m) => m.AuthModule),
  },
  
  {
    path: '**',
    component: NotfoundComponent,
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { enableTracing: false })],
  exports: [RouterModule],
})
export class AppRoutingModule {}