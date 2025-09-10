const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'dist/sakai-ng/index.html');

const fixedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Assign-Eval Project</title>
    <base href="/">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" type="image/x-icon" href="favicon.ico">
    
    <!-- Font Awesome for icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    
    <!-- PrimeNG Theme -->
    <link rel="stylesheet" type="text/css" href="assets/layout/styles/theme/mdc-light-deeppurple/theme.css">
    
    <!-- Main Styles -->
    <link rel="stylesheet" href="styles.14d0b3184418fc4a.css">
    
    <style>
        /* Inline critical CSS for faster loading */
        :root{--surface-a:#ffffff;--surface-b:#fafafa;--surface-c:rgba(0,0,0,.04);--surface-d:rgba(0,0,0,.12);--surface-e:#ffffff;--surface-f:#ffffff;--text-color:rgba(0, 0, 0, 0.87);--text-color-secondary:rgba(0, 0, 0, 0.6);--primary-color:#673AB7;--primary-color-text:#ffffff;--font-family:Roboto, Helvetica Neue Light, Helvetica Neue, Helvetica, Arial, Lucida Grande, sans-serif;--surface-0:#ffffff;--surface-50:#FAFAFA;--surface-100:#F5F5F5;--surface-200:#EEEEEE;--surface-300:#E0E0E0;--surface-400:#BDBDBD;--surface-500:#9E9E9E;--surface-600:#757575;--surface-700:#616161;--surface-800:#424242;--surface-900:#212121;--gray-50:#FAFAFA;--gray-100:#F5F5F5;--gray-200:#EEEEEE;--gray-300:#E0E0E0;--gray-400:#BDBDBD;--gray-500:#9E9E9E;--gray-600:#757575;--gray-700:#616161;--gray-800:#424242;--gray-900:#212121;--content-padding:1rem;--inline-spacing:0.5rem;--border-radius:4px;--surface-ground:#fafafa;--surface-section:#ffffff;--surface-card:#ffffff;--surface-overlay:#ffffff;--surface-border:rgba(0,0,0,.12);--surface-hover:rgba(0,0,0,.04);--maskbg:rgba(0, 0, 0, 0.32);--focus-ring:none;color-scheme:light}
        *{box-sizing:border-box}
        html{height:100%;font-size:10px}
        body{font-family:var(--font-family);color:var(--text-color);background-color:var(--surface-ground);margin:0;padding:0;min-height:100%;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
    </style>
</head>
<body>
    <app-root></app-root>
    <script src="runtime.9602bb061edd0d81.js" type="module"></script>
    <script src="polyfills.654960869b7e2443.js" type="module"></script>
    <script src="scripts.681c05baad74683e.js" defer></script>
    <script src="main.5d92e79eeebf01c2.js" type="module"></script>
</body>
</html>`;

if (fs.existsSync(path.dirname(indexPath))) {
    fs.writeFileSync(indexPath, fixedHtml, 'utf8');
    console.log(' Created fixed index.html with proper CSS loading');
} else {
    console.log(' dist directory not found');
} 