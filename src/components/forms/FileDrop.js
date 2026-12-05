import React from 'react';
import { uploadName } from '../../services/storage';
import { formatBytes } from '../../utils/format';

/**
 * File picker with drag & drop; `files` is always an array. With `folder`, a whole folder can be
 * picked as well: its files keep their paths inside it (e.g. a Hugging Face model snapshot).
 */
export function FileDrop({ name, label, files, onChange, multiple = false, folder = false, accept }) {
    const take = (fileList) => {
        const picked = Array.from(fileList || []);
        if (picked.length) onChange(multiple ? picked : picked.slice(0, 1));
    };

    const summary = files.length
        ? files.map((file) => `${uploadName(file)} (${formatBytes(file.size)})`)
        : [multiple ? 'Drop files here or click to choose' : 'Drop a file here or click to choose'];

    return (
        <div className="form-field">
            {label && <label htmlFor={`file-${name}`}>{label}</label>}
            <div
                className="upload_input_container"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                    event.preventDefault();
                    take(event.dataTransfer.files);
                }}
            >
                {summary.map((line) => (
                    <p key={line}>{line}</p>
                ))}
                <input
                    id={`file-${name}`}
                    className="upload_input"
                    type="file"
                    multiple={multiple}
                    accept={accept}
                    onChange={(event) => take(event.target.files)}
                />
            </div>
            {folder && (
                <label className="folder_pick">
                    or choose a folder{' '}
                    <input
                        type="file"
                        name={`folder-${name}`}
                        webkitdirectory=""
                        directory=""
                        onChange={(event) => take(event.target.files)}
                    />
                </label>
            )}
        </div>
    );
}

export default FileDrop;
