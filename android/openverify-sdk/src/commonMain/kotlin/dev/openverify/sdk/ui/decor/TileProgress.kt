package dev.openverify.sdk.ui.decor

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp
import dev.openverify.sdk.ui.text.Text
import dev.openverify.sdk.ui.theme.MonoStyle

/** A tile of the progress row: a part already done, the current one, or one still to come. */
internal enum class Tile { DONE, CURRENT, PENDING }

/** The tiles of part [current] (1-based) of [total]. */
internal fun tilesOf(current: Int, total: Int): List<Tile> {
    require(total >= 1 && current in 1..total) { "A part is 1 to the number of parts" }
    return List(total) { index ->
        when {
            index + 1 < current -> Tile.DONE
            index + 1 == current -> Tile.CURRENT
            else -> Tile.PENDING
        }
    }
}

/** The mono count beside the tiles, `01/06`: two digits a side, ASCII in every language. */
internal fun progressCount(current: Int, total: Int): String =
    "${current.toString().padStart(2, '0')}/${total.toString().padStart(2, '0')}"

/**
 * The tile progress: a row of small rectangular tiles and the `01/06` count in the system monospace.
 * It repeats, as a picture, what a text beside it says in words (the capture's "Photo 1 of 2"), so
 * it is hidden from screen readers.
 */
@Composable
internal fun TileProgress(current: Int, total: Int, modifier: Modifier = Modifier) {
    val colours = MaterialTheme.colorScheme
    Row(
        modifier = modifier.testTag(DecorTags.TILES).clearAndSetSemantics { },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
            tilesOf(current, total).forEach { tile ->
                Box(
                    Modifier
                        .weight(1f)
                        .height(if (tile == Tile.CURRENT) 6.dp else 4.dp)
                        .clip(RoundedCornerShape(1.dp))
                        .background(
                            when (tile) {
                                Tile.DONE -> colours.primary.copy(alpha = 0.45f)
                                Tile.CURRENT -> colours.primary
                                Tile.PENDING -> colours.outlineVariant
                            },
                        ),
                )
            }
        }
        Text(
            text = progressCount(current, total),
            style = MaterialTheme.typography.labelMedium.merge(MonoStyle),
            color = colours.onSurfaceVariant,
        )
    }
}
