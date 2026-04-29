module.exports = {
  apps: [
    {
      name: 'compass',
      script: './dist/index.cjs',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 4005,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 4005,
      },
      error_file: '/var/log/compass/error.log',
      out_file: '/var/log/compass/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
