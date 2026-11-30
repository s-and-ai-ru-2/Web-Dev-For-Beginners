WITH
  trimmed AS (
    SELECT
      input,
      TRIM(input, CHAR(32, 9, 10, 13)) AS trimmed
    FROM
      bob
  ),
  response_traits AS (
    SELECT
      input,
      trimmed = '' AS is_silence,
      trimmed LIKE '%?' AS is_question,
      trimmed GLOB '*[a-zA-Z]*'
      AND trimmed = UPPER(trimmed) AS is_yelling
    FROM
      trimmed
  )
UPDATE bob
SET
  reply = CASE
    WHEN response_traits.is_silence THEN 'Fine. Be that way!'
    WHEN response_traits.is_yelling
    AND response_traits.is_question THEN 'Calm down, I know what I''m doing!'
    WHEN response_traits.is_yelling THEN 'Whoa, chill out!'
    WHEN response_traits.is_question THEN 'Sure.'
    ELSE 'Whatever.'
  END
FROM
  response_traits
WHERE
  bob.input = response_traits.input;
