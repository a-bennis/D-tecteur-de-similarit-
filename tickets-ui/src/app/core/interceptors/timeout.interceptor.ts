import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout } from 'rxjs/operators';

@Injectable()
export class TimeoutInterceptor implements HttpInterceptor {
  
  // Timeout configuration
  private readonly defaultTimeout = 300000; // 5 minutes for Ollama operations
  private readonly shortTimeout = 30000; // 30 seconds for regular operations
  
  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Determine timeout based on endpoint
    let timeoutValue = this.defaultTimeout;
    
    // Use shorter timeout for non-chat operations
    if (!request.url.includes('/chat') && !request.url.includes('/ollama')) {
      timeoutValue = this.shortTimeout;
    }
    
    return next.handle(request).pipe(
      timeout(timeoutValue)
    );
  }
} 