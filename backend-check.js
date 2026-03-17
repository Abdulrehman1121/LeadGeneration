const { spawn } = require('child_process');
const server = spawn('node', ['server.js'], { cwd: 'c:/Users/lenovo/OneDrive/Desktop/files/backend' });

server.stdout.on('data', (data) => console.log(`STDOUT: ${data}`));
server.stderr.on('data', (data) => console.error(`STDERR: ${data}`));
server.on('close', (code) => console.log(`Server exited with code ${code}`));

setTimeout(() => {
  console.log('Diagnostic check complete.');
  process.exit(0);
}, 20000);
