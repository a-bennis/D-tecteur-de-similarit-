const fs = require('fs');
const path = require('path');

const distPath = path.join(__dirname, 'dist', 'sakai-ng');
const indexPath = path.join(distPath, 'index.html');

if (!fs.existsSync(indexPath)) {
    console.log('index.html not found, skipping CSS fix');
    process.exit(0);
}

try {
    let indexContent = fs.readFileSync(indexPath, 'utf8');
    
    // Remplacer les liens CSS pour forcer le type MIME
    indexContent = indexContent.replace(
        /<link rel="stylesheet"([^>]*?)href="([^"]*\.css)"([^>]*?)>/g,
        '<link rel="stylesheet" type="text/css"$1href="$2"$3>'
    );
    
    // Ajouter un meta pour forcer le charset
    if (!indexContent.includes('charset=utf-8')) {
        indexContent = indexContent.replace(
            '<head>',
            '<head>\n  <meta charset="utf-8">'
        );
    }
    
    fs.writeFileSync(indexPath, indexContent);
    console.log('CSS loading fix applied successfully');
    
} catch (error) {
    console.error('Error applying CSS fix:', error);
    process.exit(1);
}