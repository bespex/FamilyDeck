// Few rules, all of them about mistakes and none about taste: what TypeScript does not see.
import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";

export default ts.config(
  { ignores: ["dist", "src-tauri", "crates", ".scratch"] },
  {
    files: ["src/**/*.{ts,tsx}", "tools/**/*.mjs"],
    languageOptions: { parser: ts.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { "react-hooks": hooks },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-constant-binary-expression": "error",
      "no-dupe-else-if": "error",
      "no-self-assign": "error",
      "no-self-compare": "error",
      "no-unsafe-finally": "error",
      "no-debugger": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  { files: ["tools/**", "src/**/*.test.ts"], rules: { "no-console": "off" } },
);
