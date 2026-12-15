# Old Town newspaper photographs

*La Voce di Vellara* is a fictional Italian newspaper. Its market wrapping and cooper’s bench clippings share two archival photographs. Each dateline identifies the publication date of the source issue. The source records do not establish when the photographs were taken.

The JPEGs come from the Hugging Face viewer for Daniel van Strien’s [Europeana Historical Newspaper Photographs (1890–1946), 2026](https://huggingface.co/datasets/biglam/europeana-newspaper-photographs/tree/d7940d4419f68ee6704d0bef040bacdba608340e). We checked both crops against the Europeana scans and both rights statements against the IIIF manifests. Each JSON record preserves the source page, crop coordinates, dataset revision and JPEG checksum.

[Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/) identifies works believed free of known copyright restrictions. The mark grants no license and waives no rights.

## Hammershus ruins, Bornholm

[Page 18](https://www.europeana.eu/item/9200355/BibliographicResource_3000117724289/$18) · [IIIF manifest](https://iiif.europeana.eu/presentation/9200355/BibliographicResource_3000117724289/manifest) · [Hub row 31](https://huggingface.co/datasets/biglam/europeana-newspaper-photographs/viewer/default/train?row=31) · [`2339e273820e_1`](2339e273820e_1.json)

> Berliner Börsenzeitung - 1925-06-21 - https://www.europeana.eu/item/9200355/BibliographicResource_3000117724289. Staatsbibliothek zu Berlin - Preußischer Kulturbesitz. Public Domain Mark - http://creativecommons.org/publicdomain/mark/1.0/

## Smoke at the Sava docks, Belgrade

[Page 1](https://www.europeana.eu/item/9200339/BibliographicResource_3000095261418/$1) · [IIIF manifest](https://iiif.europeana.eu/presentation/9200339/BibliographicResource_3000095261418/manifest) · [Hub row 0](https://huggingface.co/datasets/biglam/europeana-newspaper-photographs/viewer/default/train?row=0) · [`f934faf1ef61_2`](f934faf1ef61_2.json)

> Vreme - 1933-11-03 - https://www.europeana.eu/item/9200339/BibliographicResource_3000095261418. University of Belgrade. Public Domain Mark - http://creativecommons.org/publicdomain/mark/1.0/

## Offline verification

From the repository root, run `python3 tools/studio/newsprint.py` with ImageMagick installed. Add `--bake` to regenerate the shared four-bit ink plate at `src/assets/props/vellara/press.r4`.
