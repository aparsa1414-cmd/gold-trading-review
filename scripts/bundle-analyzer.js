#!/usr/bin/env node

// Bundle analyzer for Gold Trading Platform
// Analyzes bundle size, identifies optimization opportunities, and generates reports

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

class BundleAnalyzer {
  constructor() {
    this.projectRoot = process.cwd()
    this.buildDir = path.join(this.projectRoot, '.next')
    this.analysisDir = path.join(this.projectRoot, 'bundle-analysis')
    this.report = {
      timestamp: new Date().toISOString(),
      totalSize: 0,
      chunks: [],
      recommendations: [],
      performance: {
        firstLoad: 0,
        interactive: 0,
        totalBlocking: 0
      }
    }
  }

  async analyze() {
    console.log('🔍 Starting bundle analysis...')

    try {
      // Ensure build exists
      if (!fs.existsSync(this.buildDir)) {
        console.log('📦 Building project first...')
        execSync('npm run build', { stdio: 'inherit' })
      }

      // Analyze static files
      await this.analyzeStaticFiles()

      // Analyze chunks
      await this.analyzeChunks()

      // Analyze dependencies
      await this.analyzeDependencies()

      // Generate recommendations
      this.generateRecommendations()

      // Generate report
      await this.generateReport()

      console.log('✅ Bundle analysis complete!')
      console.log(`📊 Report saved to: ${this.analysisDir}/bundle-report.json`)
    } catch (error) {
      console.error('❌ Bundle analysis failed:', error.message)
      process.exit(1)
    }
  }

  async analyzeStaticFiles() {
    console.log('📁 Analyzing static files...')

    const staticDir = path.join(this.buildDir, 'static')
    if (!fs.existsSync(staticDir)) return

    const files = this.getFilesRecursively(staticDir)

    for (const file of files) {
      const stats = fs.statSync(file)
      const relativePath = path.relative(this.buildDir, file)
      const size = stats.size

      this.report.totalSize += size

      this.report.chunks.push({
        type: 'static',
        path: relativePath,
        size: size,
        sizeFormatted: this.formatBytes(size),
        extension: path.extname(file),
        lastModified: stats.mtime
      })
    }
  }

  async analyzeChunks() {
    console.log('🧩 Analyzing JavaScript chunks...')

    const chunksDir = path.join(this.buildDir, 'static', 'chunks')
    if (!fs.existsSync(chunksDir)) return

    const chunkFiles = fs
      .readdirSync(chunksDir)
      .filter((file) => file.endsWith('.js'))
      .map((file) => path.join(chunksDir, file))

    for (const file of chunkFiles) {
      const stats = fs.statSync(file)
      const size = stats.size
      const content = fs.readFileSync(file, 'utf8')

      this.report.totalSize += size

      // Analyze chunk content
      const analysis = this.analyzeChunkContent(content, file)

      this.report.chunks.push({
        type: 'chunk',
        path: path.relative(this.buildDir, file),
        size: size,
        sizeFormatted: this.formatBytes(size),
        analysis: analysis,
        lastModified: stats.mtime
      })
    }
  }

  analyzeChunkContent(content, filePath) {
    const fileName = path.basename(filePath)

    // Identify chunk type based on filename
    let chunkType = 'unknown'
    if (fileName.includes('framework')) chunkType = 'framework'
    else if (fileName.includes('ui')) chunkType = 'ui'
    else if (fileName.includes('charts')) chunkType = 'charts'
    else if (fileName.includes('forms')) chunkType = 'forms'
    else if (fileName.includes('vendor')) chunkType = 'vendor'
    else if (fileName.includes('main')) chunkType = 'main'
    else if (fileName.includes('pages')) chunkType = 'pages'

    // Count imports and exports
    const importCount = (content.match(/import\s+/g) || []).length
    const exportCount = (content.match(/export\s+/g) || []).length

    // Count React components
    const componentCount = (
      content.match(/React\.createElement|jsx|jsxs/g) || []
    ).length

    // Count hooks usage
    const hookCount = (content.match(/use[A-Z]\w+/g) || []).length

    // Estimate gzip size
    const gzipSize = this.estimateGzipSize(content)

    return {
      chunkType,
      importCount,
      exportCount,
      componentCount,
      hookCount,
      gzipSize: this.formatBytes(gzipSize),
      compressionRatio: (((size - gzipSize) / size) * 100).toFixed(1) + '%'
    }
  }

  async analyzeDependencies() {
    console.log('📦 Analyzing dependencies...')

    const packageJsonPath = path.join(this.projectRoot, 'package.json')
    if (!fs.existsSync(packageJsonPath)) return

    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
    const dependencies = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies
    }

    // Analyze each dependency
    for (const [name, version] of Object.entries(dependencies)) {
      const analysis = await this.analyzeDependency(name, version)
      this.report.chunks.push({
        type: 'dependency',
        name,
        version,
        ...analysis
      })
    }
  }

  async analyzeDependency(name, version) {
    try {
      // Get package size from bundlephobia API
      const response = await fetch(
        `https://bundlephobia.com/api/size?package=${name}@${version}`
      )
      const data = await response.json()

      return {
        size: data.size,
        sizeFormatted: this.formatBytes(data.size),
        gzipSize: data.gzipSize,
        gzipSizeFormatted: this.formatBytes(data.gzipSize),
        dependencyCount: data.dependencyCount,
        hasSideEffects: data.hasSideEffects
      }
    } catch (error) {
      return {
        size: 0,
        sizeFormatted: 'Unknown',
        error: error.message
      }
    }
  }

  generateRecommendations() {
    console.log('💡 Generating optimization recommendations...')

    const recommendations = []

    // Large chunks analysis
    const largeChunks = this.report.chunks
      .filter((chunk) => chunk.type === 'chunk' && chunk.size > 100000) // > 100KB
      .sort((a, b) => b.size - a.size)

    if (largeChunks.length > 0) {
      recommendations.push({
        type: 'warning',
        category: 'Bundle Size',
        title: 'Large JavaScript chunks detected',
        description: `Found ${largeChunks.length} chunks larger than 100KB`,
        chunks: largeChunks.map((chunk) => ({
          name: chunk.path,
          size: chunk.sizeFormatted
        })),
        solution: 'Consider code splitting or lazy loading for these chunks'
      })
    }

    // Unused dependencies
    const unusedDeps = this.report.chunks.filter(
      (chunk) => chunk.type === 'dependency' && chunk.size === 0
    )

    if (unusedDeps.length > 0) {
      recommendations.push({
        type: 'info',
        category: 'Dependencies',
        title: 'Potentially unused dependencies',
        description: `Found ${unusedDeps.length} dependencies with unknown size`,
        dependencies: unusedDeps.map((dep) => dep.name),
        solution: 'Review and remove unused dependencies'
      })
    }

    // Compression opportunities
    const lowCompressionChunks = this.report.chunks.filter(
      (chunk) =>
        chunk.analysis && parseFloat(chunk.analysis.compressionRatio) < 60
    )

    if (lowCompressionChunks.length > 0) {
      recommendations.push({
        type: 'warning',
        category: 'Compression',
        title: 'Low compression ratio detected',
        description: `Found ${lowCompressionChunks.length} chunks with compression ratio < 60%`,
        solution: 'Review code for optimization opportunities'
      })
    }

    // Framework chunk size
    const frameworkChunk = this.report.chunks.find(
      (chunk) => chunk.analysis && chunk.analysis.chunkType === 'framework'
    )

    if (frameworkChunk && frameworkChunk.size > 200000) {
      // > 200KB
      recommendations.push({
        type: 'warning',
        category: 'Framework',
        title: 'Large framework chunk',
        description: `Framework chunk is ${frameworkChunk.sizeFormatted}`,
        solution:
          'Consider using React 18 features like Suspense and concurrent rendering'
      })
    }

    this.report.recommendations = recommendations
  }

  async generateReport() {
    console.log('📊 Generating analysis report...')

    // Create analysis directory
    if (!fs.existsSync(this.analysisDir)) {
      fs.mkdirSync(this.analysisDir, { recursive: true })
    }

    // Generate JSON report
    const reportPath = path.join(this.analysisDir, 'bundle-report.json')
    fs.writeFileSync(reportPath, JSON.stringify(this.report, null, 2))

    // Generate HTML report
    const htmlReport = this.generateHTMLReport()
    const htmlPath = path.join(this.analysisDir, 'bundle-report.html')
    fs.writeFileSync(htmlPath, htmlReport)

    // Generate summary
    this.generateSummary()
  }

  generateHTMLReport() {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bundle Analysis Report - Gold Trading Platform</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; }
        .content { padding: 30px; }
        .metric { display: inline-block; margin: 10px 20px 10px 0; padding: 15px; background: #f8f9fa; border-radius: 6px; }
        .metric-value { font-size: 24px; font-weight: bold; color: #2c3e50; }
        .metric-label { font-size: 14px; color: #6c757d; }
        .chunk { margin: 10px 0; padding: 15px; border: 1px solid #e9ecef; border-radius: 6px; }
        .chunk-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
        .chunk-name { font-weight: bold; color: #2c3e50; }
        .chunk-size { color: #6c757d; }
        .recommendation { margin: 15px 0; padding: 15px; border-left: 4px solid #007bff; background: #f8f9fa; }
        .recommendation.warning { border-left-color: #ffc107; }
        .recommendation.error { border-left-color: #dc3545; }
        .recommendation-title { font-weight: bold; margin-bottom: 5px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e9ecef; }
        th { background: #f8f9fa; font-weight: bold; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Bundle Analysis Report</h1>
            <p>Gold Trading Platform - ${this.report.timestamp}</p>
        </div>
        <div class="content">
            <h2>Summary</h2>
            <div class="metric">
                <div class="metric-value">${this.formatBytes(this.report.totalSize)}</div>
                <div class="metric-label">Total Bundle Size</div>
            </div>
            <div class="metric">
                <div class="metric-value">${this.report.chunks.length}</div>
                <div class="metric-label">Total Chunks</div>
            </div>
            <div class="metric">
                <div class="metric-value">${this.report.recommendations.length}</div>
                <div class="metric-label">Recommendations</div>
            </div>

            <h2>Chunks Analysis</h2>
            ${this.report.chunks
              .map(
                (chunk) => `
                <div class="chunk">
                    <div class="chunk-header">
                        <span class="chunk-name">${chunk.path || chunk.name}</span>
                        <span class="chunk-size">${chunk.sizeFormatted}</span>
                    </div>
                    ${
                      chunk.analysis
                        ? `
                        <div>Type: ${chunk.analysis.chunkType}</div>
                        <div>Imports: ${chunk.analysis.importCount}</div>
                        <div>Components: ${chunk.analysis.componentCount}</div>
                        <div>Gzip Size: ${chunk.analysis.gzipSize}</div>
                        <div>Compression: ${chunk.analysis.compressionRatio}</div>
                    `
                        : ''
                    }
                </div>
            `
              )
              .join('')}

            <h2>Recommendations</h2>
            ${this.report.recommendations
              .map(
                (rec) => `
                <div class="recommendation ${rec.type}">
                    <div class="recommendation-title">${rec.title}</div>
                    <div>${rec.description}</div>
                    <div><strong>Solution:</strong> ${rec.solution}</div>
                </div>
            `
              )
              .join('')}
        </div>
    </div>
</body>
</html>
    `
  }

  generateSummary() {
    console.log('\n📊 Bundle Analysis Summary')
    console.log('========================')
    console.log(`Total Bundle Size: ${this.formatBytes(this.report.totalSize)}`)
    console.log(`Total Chunks: ${this.report.chunks.length}`)
    console.log(`Recommendations: ${this.report.recommendations.length}`)

    if (this.report.recommendations.length > 0) {
      console.log('\n💡 Top Recommendations:')
      this.report.recommendations.slice(0, 3).forEach((rec, index) => {
        console.log(`${index + 1}. ${rec.title}`)
        console.log(`   ${rec.solution}`)
      })
    }
  }

  getFilesRecursively(dir) {
    const files = []
    const items = fs.readdirSync(dir)

    for (const item of items) {
      const fullPath = path.join(dir, item)
      const stat = fs.statSync(fullPath)

      if (stat.isDirectory()) {
        files.push(...this.getFilesRecursively(fullPath))
      } else {
        files.push(fullPath)
      }
    }

    return files
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes'

    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  estimateGzipSize(content) {
    // Simple estimation based on content length
    // In a real implementation, you'd use a gzip library
    return Math.round(content.length * 0.3)
  }
}

// Run analysis if called directly
if (require.main === module) {
  const analyzer = new BundleAnalyzer()
  analyzer.analyze()
}

module.exports = BundleAnalyzer
