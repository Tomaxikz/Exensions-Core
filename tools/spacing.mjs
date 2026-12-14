const controlBlocks = new Set([
  'IfStatement',
  'TryStatement',
  'SwitchStatement',
  'ForStatement',
  'ForOfStatement',
  'WhileStatement',
]);

export default {
  meta: { name: 'core' },
  rules: {
    'blank-line-between-steps': {
      meta: {
        type: 'layout',
        fixable: 'whitespace',
        schema: [],
        messages: { separate: 'Separate these steps with a blank line.' },
      },
      create(context) {
        const source = context.sourceCode;
        return {
          BlockStatement({ body }) {
            for (let i = 1; i < body.length; i++) {
              const previous = body[i - 1];
              const next = body[i];
              if (previous.type === 'IfStatement' && next.type === 'IfStatement') continue;
              if (
                !controlBlocks.has(previous.type) &&
                next.type !== 'TryStatement' &&
                !(next.type === 'ReturnStatement' && next.argument)
              )
                continue;

              // Add space above a leading comment so it stays with its statement.
              const comments = source.getCommentsBefore(next);
              const start = comments.find((comment) => comment.loc.start.line > previous.loc.end.line) ?? next;
              if (start.loc.start.line !== previous.loc.end.line + 1) continue;

              context.report({
                node: next,
                messageId: 'separate',
                fix(fixer) {
                  const lineStart = start.range[0] - start.loc.start.column;
                  return fixer.insertTextBeforeRange([lineStart, lineStart], '\n');
                },
              });
            }
          },
        };
      },
    },
  },
};
