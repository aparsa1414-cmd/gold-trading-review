#!/bin/bash

# ===========================================
# Gold Trading Platform - Health Check Script
# ===========================================

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Health check function
check_service() {
    local service_name="$1"
    local check_command="$2"
    
    if eval "$check_command" > /dev/null 2>&1; then
        print_success "$service_name is healthy"
        return 0
    else
        print_error "$service_name is unhealthy"
        return 1
    fi
}

# Main health check
main() {
    echo "=========================================="
    echo "🏥 Gold Trading Platform Health Check"
    echo "=========================================="
    echo ""
    
    local exit_code=0
    
    # Check Docker services
    print_status "Checking Docker services..."
    
    # Check PostgreSQL
    if ! check_service "PostgreSQL" "docker-compose exec -T postgres pg_isready -U gold_user -d gold_trading"; then
        exit_code=1
    fi
    
    # Check Redis
    if ! check_service "Redis" "docker-compose exec -T redis redis-cli ping"; then
        exit_code=1
    fi
    
    # Check Application
    if ! check_service "Application" "curl -f http://localhost:3000/api/health"; then
        exit_code=1
    fi
    
    # Check specific endpoints
    print_status "Checking application endpoints..."
    
    # Health endpoint
    if curl -f http://localhost:3000/api/health > /dev/null 2>&1; then
        print_success "Health endpoint is responding"
    else
        print_error "Health endpoint is not responding"
        exit_code=1
    fi
    
    # Ping endpoint
    if curl -f http://localhost:3000/api/ping > /dev/null 2>&1; then
        print_success "Ping endpoint is responding"
    else
        print_error "Ping endpoint is not responding"
        exit_code=1
    fi
    
    # Show service status
    echo ""
    print_status "Docker services status:"
    docker-compose ps
    
    # Show logs if there are issues
    if [ $exit_code -ne 0 ]; then
        echo ""
        print_warning "Recent application logs:"
        docker-compose logs --tail=20 app
    fi
    
    echo ""
    if [ $exit_code -eq 0 ]; then
        print_success "All services are healthy! 🎉"
    else
        print_error "Some services are unhealthy! ⚠️"
    fi
    
    exit $exit_code
}

# Run health check
main "$@"
