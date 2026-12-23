# Changelog

## [0.1.1](https://github.com/alknyazeu/ai-for-developers-project-386/compare/v0.1.0...v0.1.1) (2026-12-23)


### Bug Fixes

* отвечать по контракту на неверные типы JSON и адреса с %2F ([#25](https://github.com/alknyazeu/ai-for-developers-project-386/issues/25)) ([#32](https://github.com/alknyazeu/ai-for-developers-project-386/issues/32)) ([16acb2a](https://github.com/alknyazeu/ai-for-developers-project-386/commit/16acb2ae45f780c3df7871d3ea128291d9d197ed))

## 0.1.0 (2026-12-23)


### Features

* add home page with routing and page stubs ([513459a](https://github.com/alknyazeu/ai-for-developers-project-386/commit/513459ad0f4c84eaacd396ea85ed9eaf5f17102d))
* let guests book a slot and see the confirmation ([bcf15b9](https://github.com/alknyazeu/ai-for-developers-project-386/commit/bcf15b93b507f4256f5b8f2e9cc21680f2fc1815)), refs [#25](https://github.com/alknyazeu/ai-for-developers-project-386/issues/25)
* let guests continue booking after a conflict or going back ([21e61a3](https://github.com/alknyazeu/ai-for-developers-project-386/commit/21e61a31e2ff71c092853e0416d4f1e0123a3cc8)), refs [#26](https://github.com/alknyazeu/ai-for-developers-project-386/issues/26)
* let the owner create event types and show them in the catalog ([c557da6](https://github.com/alknyazeu/ai-for-developers-project-386/commit/c557da6550188090a76ce9dbfad38b6f4089ff83)), refs [#21](https://github.com/alknyazeu/ai-for-developers-project-386/issues/21)
* run the service in Docker ([d4061ec](https://github.com/alknyazeu/ai-for-developers-project-386/commit/d4061ec99612421a1f637e132549facb2bf8bd4c)), refs [#29](https://github.com/alknyazeu/ai-for-developers-project-386/issues/29)
* serve the frontend from the jar ([0c83e8a](https://github.com/alknyazeu/ai-for-developers-project-386/commit/0c83e8adc70427c9fceaaffc3dbf1ad81d63c5c7)), refs [#28](https://github.com/alknyazeu/ai-for-developers-project-386/issues/28)
* show guests the free slots of an event type ([6973276](https://github.com/alknyazeu/ai-for-developers-project-386/commit/697327689fd57bd1518a0028eb3af9314cb06d7d)), refs [#24](https://github.com/alknyazeu/ai-for-developers-project-386/issues/24)
* show the owner upcoming bookings by day ([b17b096](https://github.com/alknyazeu/ai-for-developers-project-386/commit/b17b09603a563ca8f5d0bda95f3c28afedf9cb89)), refs [#27](https://github.com/alknyazeu/ai-for-developers-project-386/issues/27)


### Bug Fixes

* align form and server checks of event types ([8b95cbf](https://github.com/alknyazeu/ai-for-developers-project-386/commit/8b95cbf0b51f7f3f4176e72c77e83092b4f40e80)), refs [#21](https://github.com/alknyazeu/ai-for-developers-project-386/issues/21)
* keep local settings out of the image and limit the check in time ([059f226](https://github.com/alknyazeu/ai-for-developers-project-386/commit/059f22657fd5e41778c4fa36139322ce06cd40ac)), refs [#29](https://github.com/alknyazeu/ai-for-developers-project-386/issues/29)
* keep the right day and step when answers or history moves overlap ([b73157c](https://github.com/alknyazeu/ai-for-developers-project-386/commit/b73157c7b7c2a45978868ecec47291f29f148e39)), refs [#26](https://github.com/alknyazeu/ai-for-developers-project-386/issues/26)
* never answer an odd API path with a page ([db84507](https://github.com/alknyazeu/ai-for-developers-project-386/commit/db8450789c5c1a7809933f1e620a493ee0f0a89b)), refs [#28](https://github.com/alknyazeu/ai-for-developers-project-386/issues/28)
* show the confirmation to guests who left the form early ([bc45611](https://github.com/alknyazeu/ai-for-developers-project-386/commit/bc45611f97994bbf90392491d1d8dacd70502b09)), refs [#25](https://github.com/alknyazeu/ai-for-developers-project-386/issues/25)
* tighten working hours settings and slot page edge cases ([c9a104c](https://github.com/alknyazeu/ai-for-developers-project-386/commit/c9a104cc9b799aa9c091b33fa30a2af0a9d2e91a)), refs [#24](https://github.com/alknyazeu/ai-for-developers-project-386/issues/24)
