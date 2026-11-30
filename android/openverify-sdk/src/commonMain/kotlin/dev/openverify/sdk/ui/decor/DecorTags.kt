package dev.openverify.sdk.ui.decor

/**
 * Test tags of the identity's decorations. Each decoration keeps only its tag in the semantics tree:
 * no text, no description and no children, so a screen reader never reaches it.
 */
internal object DecorTags {
    const val GUILLOCHE = "openverify:decor-guilloche"
    const val SPECIMEN = "openverify:decor-specimen"
    const val TILES = "openverify:decor-tiles"
    const val STAMP = "openverify:decor-stamp"
}
