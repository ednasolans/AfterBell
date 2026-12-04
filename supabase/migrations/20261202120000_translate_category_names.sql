ALTER TABLE public.categories
    ADD COLUMN label_ca text,
    ADD COLUMN label_es text,
    ADD COLUMN label_en text;

UPDATE public.categories AS category
SET label_ca = labels.ca, label_es = labels.es, label_en = labels.en
FROM (VALUES
    ('football', 'Futbol', 'Fútbol', 'Football'),
    ('basketball', 'Bàsquet', 'Baloncesto', 'Basketball'),
    ('tennis', 'Tennis', 'Tenis', 'Tennis'),
    ('swimming', 'Natació', 'Natación', 'Swimming'),
    ('dance', 'Dansa', 'Danza', 'Dance'),
    ('drama', 'Teatre', 'Teatro', 'Drama'),
    ('music', 'Música', 'Música', 'Music'),
    ('language', 'Idiomes', 'Idiomas', 'Language'),
    ('art', 'Art', 'Arte', 'Art'),
    ('tutoring', 'Reforç escolar', 'Refuerzo escolar', 'Tutoring'),
    ('other', 'Altres', 'Otros', 'Other')
) AS labels(name, ca, es, en)
WHERE category.name = labels.name;

-- Preserve any categories added outside the original catalogue.
UPDATE public.categories
SET label_ca = initcap(replace(name, '_', ' ')),
    label_es = initcap(replace(name, '_', ' ')),
    label_en = initcap(replace(name, '_', ' '))
WHERE label_en IS NULL;

ALTER TABLE public.categories
    ALTER COLUMN label_ca SET NOT NULL,
    ALTER COLUMN label_es SET NOT NULL,
    ALTER COLUMN label_en SET NOT NULL,
    ADD CONSTRAINT categories_labels_not_blank
        CHECK (btrim(label_ca) <> '' AND btrim(label_es) <> '' AND btrim(label_en) <> '');
