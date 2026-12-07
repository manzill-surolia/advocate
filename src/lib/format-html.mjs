import beautify from 'js-beautify';

/**
 * A built page, formatted line by line, as advocate1 (विशेष अधिनियम) serves its pages: one element per
 * line, indented by depth, with inline elements (a, span, sup …) kept inside their line of text so the
 * spacing a reader sees doesn't change. Used by astro.config.mjs after every build, and by
 * scripts/format_dist.mjs to format another build the same way (to compare two builds).
 */
export const formatPage = (html) =>
  beautify.html(html, {
    indent_size: 2,
    wrap_line_length: 0,
    preserve_newlines: false,
    indent_inner_html: true,
    extra_liners: [],
    end_with_newline: true,
    templating: ['none'],
    js: { end_with_newline: false },
    css: { end_with_newline: false },
  });
