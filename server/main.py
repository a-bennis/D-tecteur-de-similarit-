#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Ultra Magic RAG v4.1 - Serveur Principal
Serveur FastAPI avec services RAG optimisés et initialisation asynchrone
"""

import logging
import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import asyncio
import os
from typing import Optional

# Import optimized logging configuration
from app.config.logging_config import setup_optimized_logging

# Setup optimized logging before any other imports
setup_optimized_logging()

# Import des configurations
from app.config.settings import get_settings
from app.api.routes import router as api_router
from app.core.conversational_chatbot import ConversationalChatbot, DatabaseType

# Import services
from app.services.rag_service import EnhancedRAGService, JiraProductsRAGService

# Configuration principale
settings = get_settings()
logger = logging.getLogger(__name__)

# Global RAG services - will be initialized asynchronously
rag_service: Optional[EnhancedRAGService] = None
jira_products_rag_service: Optional[JiraProductsRAGService] = None

async def initialize_rag_services():
    """Initialize RAG services in background"""
    global rag_service, jira_products_rag_service
    
    try:
        logger.info("🔄 Starting background initialization of RAG services...")
        
        # Initialize both services concurrently
        enhanced_rag = EnhancedRAGService()
        jira_products_rag = JiraProductsRAGService()
        
        # Start initialization concurrently
        await asyncio.gather(
            enhanced_rag.initialize_async(),
            jira_products_rag.initialize_async(),
            return_exceptions=True
        )
        
        # Assign to global variables
        rag_service = enhanced_rag
        jira_products_rag_service = jira_products_rag
        
        logger.info(" All RAG services initialized successfully")
        
    except Exception as e:
        logger.error(f" RAG services initialization failed: {e}")
        # Don't raise exception to allow server to start

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    # Startup
    try:
        # Start RAG services initialization in background
        asyncio.create_task(initialize_rag_services())
        logging.info(" Server starting - RAG services initializing in background")
        yield
    except Exception as e:
        logging.error(f" Application startup failed: {e}")
        yield
    finally:
        # Cleanup
        logging.info("🔄 Server shutting down")

# Création de l'application FastAPI
app = FastAPI(
    title=settings.API_TITLE,
    description=settings.API_DESCRIPTION,
    version=settings.API_VERSION,
    docs_url=settings.DOCS_URL,
    redoc_url=settings.REDOC_URL,
    openapi_url=settings.OPENAPI_URL,
    lifespan=lifespan
)

# Configuration CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_allowed_origins(),
    allow_credentials=settings.ALLOW_CREDENTIALS,
    allow_methods=settings.ALLOWED_METHODS,
    allow_headers=settings.ALLOWED_HEADERS,
)

# Mount static files
app.mount("/static", StaticFiles(directory="app/static"), name="static")

# Inclusion des routes API
app.include_router(api_router)

@app.get("/")
async def root():
    """Point d'entrée principal de l'API"""
    return {
        "message": " Ultra Magic RAG v4.1 API",
        "version": settings.API_VERSION,
        "status": "active",
        "documentation": {
            "swagger": f"http://{settings.HOST}:{settings.PORT}{settings.DOCS_URL}",
            "redoc": f"http://{settings.HOST}:{settings.PORT}{settings.REDOC_URL}"
        },
        "features": [
            "🧠 Multi-Model ML",
            " Neo4j Graph Database", 
            "🔍 Qdrant Vector Database",
            "⚡ FAISS Integration",
            " Enhanced Similarity",
            "🧩 Intelligent Clustering",
            "💾 Multi-Level Caching",
            "🔄 Hybrid Search"
        ]
    }

@app.get("/api/v1/info")
async def get_info():
    """Get API information"""
    base_url = f"http://{settings.HOST}:{settings.PORT}"
    return {
        "name": "HPS Tickets API",
        "version": "1.0.0",
        "docs": f"{base_url}{settings.DOCS_URL}",
        "redoc": f"{base_url}{settings.REDOC_URL}",
        "status": "running"
    }

if __name__ == "__main__":
    # Set reload flag to prevent duplicate initialization
    os.environ['RUN_MAIN'] = 'true'
    
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level=settings.LOG_LEVEL.lower(),
        # Add timeout configurations for Ollama operations
        timeout_keep_alive=300,  # 5 minutes keep-alive
        timeout_graceful_shutdown=60,  # 1 minute graceful shutdown
        limit_concurrency=50,  # Limit concurrent connections
        limit_max_requests=1000  # Restart workers after 1000 requests
    ) 