const { spawn } = require('child_process');
const frontend = spawn('npm', ['run', 'dev'], { 
  cwd: 'c:/Users/lenovo/OneDrive/Desktop/files/frontend',
  shell: true 
});

frontend.stdout.on('data', (data) => console.log(`STDOUT: ${data}`));
frontend.stderr.on('data', (data) => console.error(`STDERR: ${data}`));
frontend.on('close', (code) => console.log(`Frontend exited with code ${code}`));

setTimeout(() => {
  console.log('Frontend check complete.');
  process.exit(0);
}, 20000);
