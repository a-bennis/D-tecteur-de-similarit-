import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChatModule } from './pages/chat.module';
import { ChatSimilarityRoutingModule } from './chat-similarity-routing.module';

@NgModule({
  imports: [
    CommonModule,
    ChatModule,
    ChatSimilarityRoutingModule
  ]
})
export class ChatSimilarityModule { }
