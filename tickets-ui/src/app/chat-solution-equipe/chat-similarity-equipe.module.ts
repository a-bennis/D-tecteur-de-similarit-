import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

// PrimeNG Modules
import { ButtonModule } from 'primeng/button';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { ScrollPanelModule } from 'primeng/scrollpanel';
import { TooltipModule } from 'primeng/tooltip';
import { RippleModule } from 'primeng/ripple';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { AvatarModule } from 'primeng/avatar';
import { MenuModule } from 'primeng/menu';
import { BadgeModule } from 'primeng/badge';
import { ChipModule } from 'primeng/chip';
import { SelectButtonModule } from 'primeng/selectbutton';
import { InputTextModule } from 'primeng/inputtext';

// Routing
import { ChatSimilarityRoutingModule } from './chat-similarity-routing.module';

// Components
import { ChatComponent } from './pages/chat.component';

@NgModule({
  declarations: [
    ChatComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ChatSimilarityRoutingModule,
    
    // PrimeNG Modules
    ButtonModule,
    InputTextareaModule,
    ScrollPanelModule,
    TooltipModule,
    RippleModule,
    ProgressSpinnerModule,
    AvatarModule,
    MenuModule,
    BadgeModule,
    ChipModule,
    SelectButtonModule,
    InputTextModule
  ]
})
export class ChatSimilarityEquipeModule { } 