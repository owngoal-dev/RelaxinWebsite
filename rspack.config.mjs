import path from 'node:path';
import { rspack } from '@rspack/core';

export default {
  entry: './src/main.jsx',
  output: {
    path: path.resolve('dist'),
    publicPath: '/',
    filename: 'assets/index-[contenthash:8].js',
    cssFilename: 'assets/index-[contenthash:8].css',
    clean: true,
  },
  devtool: false,
  performance: { hints: false },
  experiments: { css: true },
  resolve: { extensions: ['.jsx', '.js'] },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        loader: 'builtin:swc-loader',
        options: {
          jsc: {
            parser: { syntax: 'ecmascript', jsx: true },
            transform: { react: { runtime: 'automatic' } },
          },
        },
      },
      {
        test: /\.css$/,
        type: 'css',
        use: [
          {
            loader: 'postcss-loader',
            options: { postcssOptions: { plugins: ['@tailwindcss/postcss'] } },
          },
        ],
      },
      { test: /\.md$/, type: 'asset/source' },
    ],
  },
  plugins: [
    new rspack.HtmlRspackPlugin({ template: './index.html', scriptLoading: 'module' }),
    new rspack.CopyRspackPlugin({ patterns: [{ from: 'public', to: '.' }] }),
  ],
  optimization: {
    minimizer: [
      new rspack.SwcJsMinimizerRspackPlugin({ extractComments: false }),
      new rspack.LightningCssMinimizerRspackPlugin(),
    ],
  },
  devServer: { static: 'public', hot: true, port: 5173 },
};
