import tsParser from '@typescript-eslint/parser';
export default [{ ignores: ['dist/**','node_modules/**','out/**'] }, { files:['**/*.ts'], languageOptions:{ parser:tsParser, parserOptions:{ ecmaVersion:'latest', sourceType:'module' } }, rules:{'no-unused-vars':'off'} }];
