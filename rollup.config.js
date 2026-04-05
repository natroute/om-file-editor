import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terser from '@rollup/plugin-terser';
import typescript from '@rollup/plugin-typescript';

const production = !process.env.ROLLUP_WATCH;

export default {
	input: 'src/main.ts',
	output: {
		file: 'public/bundle.js',
		format: 'iife',
		sourcemap: true,
		inlineDynamicImports: true
	},
	plugins: [
		resolve({ preferBuiltins: false }),
		typescript({
			compilerOptions: {
				moduleResolution: 'bundler',
				lib: ['es2024', 'dom'],
				target: 'es2024',

				noImplicitAny: true,
			}
		}),
		commonjs(),
		production && terser(),
	],
};