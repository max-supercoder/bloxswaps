module.exports = {
  apps: [
    {
      name: "roblox-agent",
      script: "dist/index.js",
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env_file: ".env",
      log_date_format: "HH:mm:ss",
    },
  ],
};
