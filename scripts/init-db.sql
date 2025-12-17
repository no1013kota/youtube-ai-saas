-- Database initialization script for YouTube Analytics SaaS
-- This script runs automatically when the PostgreSQL container starts

-- Create additional databases if needed
-- CREATE DATABASE youtube_analytics_test;

-- Create extensions that might be needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create a user for the application (optional, can use postgres user)
-- CREATE USER youtube_app WITH PASSWORD 'app_password';
-- GRANT ALL PRIVILEGES ON DATABASE youtube_analytics TO youtube_app;

-- Set timezone
SET timezone = 'UTC';