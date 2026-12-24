alter table intern.assessments
  alter column total_points type numeric
  using total_points::numeric;