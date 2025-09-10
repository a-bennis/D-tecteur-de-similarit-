// src/app/chat-similarity-equipe/pages/chat.module.ts
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';

// PrimeNG Modules (version compatible)
import { BadgeModule } from 'primeng/badge';
import { SelectButtonModule } from 'primeng/selectbutton';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MenuModule } from 'primeng/menu';
import { InputTextareaModule } from 'primeng/inputtextarea'; // Module textarea correct
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ChipModule } from 'primeng/chip';
import { DropdownModule } from 'primeng/dropdown';
import { TooltipModule } from 'primeng/tooltip';
import { InputSwitchModule } from 'primeng/inputswitch';

// Routing
import { ChatRoutingModule } from './chat-routing.module';

// Components
import { ChatComponent } from './chat.component';

// Services
import { ChatApiService } from '@app/core/services/chat-api.service';

@NgModule({
  declarations: [
    ChatComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    HttpClientModule,
    ChatRoutingModule,
    
    // PrimeNG Modules
    BadgeModule,
    SelectButtonModule,
    AvatarModule,
    ButtonModule,
    InputTextModule,
    MenuModule,
    InputTextareaModule,
    ProgressSpinnerModule,
    ChipModule,
    DropdownModule,
    TooltipModule,
    InputSwitchModule
  ],
  providers: [
    ChatApiService
  ]
})
export class ChatModule { }