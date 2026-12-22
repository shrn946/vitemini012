import ts from 'typescript-eslint'
export default [...ts.configs.recommended,{rules:{'@typescript-eslint/ban-ts-comment':'off','@typescript-eslint/no-explicit-any':'off','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_'}]}}]
